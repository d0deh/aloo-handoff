"""Assemble labelled turn fixtures from the offline segments, then score every
100 ms packet boundary with Smart Turn v3.2 (local ONNX, CPU).

Output: fixtures/scenarios.json  (frame RMS, word timeline, labels, Smart Turn
probabilities, per-call inference ms). No audio or text leaves this machine.
Run: .venv/Scripts/python -I build_fixtures.py   (from harness/)"""
import json, os, time, hashlib
import numpy as np, soundfile as sf, onnxruntime as ort
from transformers import WhisperFeatureExtractor

HERE = os.path.dirname(os.path.abspath(__file__))
SR, FRAME = 16000, 1600  # ALO's capture packet cadence is 100 ms (tapTiming.checkMs)
ALO_AR = r"C:\Users\Admin\Desktop\tarjimak\tests\fixtures\speech\ar-live.wav"
MODEL = os.path.join(HERE, 'models', 'smart-turn-v3.2-cpu.onnx')
rng = np.random.default_rng(20261117)

segs = {s['id']: s for s in json.load(open(os.path.join(HERE, 'fixtures', 'segments.json'), encoding='utf-8-sig'))}


def load(id_):
    a, sr = sf.read(os.path.join(HERE, 'fixtures', 'segments', id_ + '.wav'), dtype='float32')
    assert sr == SR
    return trim(a), segs[id_]


def trim(a, thr=0.004):
    idx = np.where(np.abs(a) > thr)[0]
    return a[max(0, idx[0] - 160): idx[-1] + 160] if len(idx) else a


def arabic():
    a, sr = sf.read(ALO_AR, dtype='float32')
    t = np.arange(0, len(a) / sr, 1 / SR)
    return trim(np.interp(t, np.arange(len(a)) / sr, a).astype(np.float32))


def silence(sec):
    return np.zeros(int(sec * SR), np.float32)


def build(parts):
    """parts: list of ('speech', audio, words, text) | ('pause', seconds, label)."""
    audio, words, labels, t = [silence(0.6)], [], [], 0.6
    spans = []
    for p in parts:
        if p[0] == 'speech':
            _, a, w, text = p
            start = t
            for i, x in enumerate(w):
                words.append({'ms': round((start + x['ms'] / 1000) * 1000), 'text': x['text']})
            audio.append(a); t += len(a) / SR
            spans.append((start, t, text))
        else:
            _, sec, label = p
            labels.append({'kind': label, 'start': round(t * 1000), 'end': round((t + sec) * 1000)})
            audio.append(silence(sec)); t += sec
    end = t
    labels.append({'kind': 'complete', 'start': round(end * 1000), 'end': None})
    audio.append(silence(9.0))
    return np.concatenate(audio), words, labels, spans, end


BABBLE_POOL = [load(k)[0] for k in segs]


def babble(n):
    out = np.zeros(n, np.float32)
    for _ in range(5):
        src = BABBLE_POOL[rng.integers(len(BABBLE_POOL))][::-1]
        loop = np.tile(src, n // len(src) + 2)
        off = rng.integers(len(src))
        out += loop[off: off + n]
    return out / 5


def mix(audio, cond, speech_rms):
    if cond == 'clean':
        return audio + rng.normal(0, 3e-4, len(audio)).astype(np.float32)  # quiet-room floor
    if cond == 'babble20':
        n = babble(len(audio)); return audio + n * (speech_rms / 10 / (np.sqrt(np.mean(n ** 2)) + 1e-9))
    if cond == 'babble10':
        n = babble(len(audio)); return audio + n * (speech_rms / np.sqrt(10) / (np.sqrt(np.mean(n ** 2)) + 1e-9))
    raise ValueError(cond)


def scenarios():
    out = []
    for k in ['yes_d', 'yes_z', 'no_z', 'thanks_d', 'howmuch_z', 'entrance_d', 'hotel_z', 'lost_d']:
        a, s = load(k)
        out.append(('complete-' + k, [('speech', a, s['words'], s['text'])], 'en'))
    for pair in 'abcde':
        a1, s1 = load(pair + '1_' + ('d' if pair in 'ace' else 'z'))
        a2, s2 = load(pair + '2_' + ('d' if pair in 'ace' else 'z'))
        for pause in (0.8, 1.5, 2.5, 3.5):
            out.append((f'midpause-{pair}-{pause}', [('speech', a1, s1['words'], s1['text']), ('pause', pause, 'incomplete'),
                                                   ('speech', a2, s2['words'], s2['text'])], 'en'))
    f1, s1 = load('f1_z'); f2, s2 = load('f2_z')
    for pause in (1.5, 3.0):
        out.append((f'sentence-gap-f-{pause}', [('speech', f1, s1['words'], s1['text']), ('pause', pause, 'sentence-gap'),
                                               ('speech', f2, s2['words'], s2['text'])], 'en'))
    ar = arabic()
    out.append(('ar-complete', [('speech', ar, [{'ms': 0, 'text': 'فين'}, {'ms': 450, 'text': 'المدخل؟'}], 'فين المدخل؟')], 'ar'))
    cut = int(0.42 * SR)  # after the first word, constructed
    for pause in (1.5, 2.5):
        out.append((f'ar-midpause-{pause}', [('speech', ar[:cut], [{'ms': 0, 'text': 'فين'}], 'فين'), ('pause', pause, 'incomplete'),
                                            ('speech', ar[cut:], [{'ms': 0, 'text': 'المدخل؟'}], 'المدخل؟')], 'ar'))
    return out


def main():
    fx = WhisperFeatureExtractor(chunk_length=8)
    so = ort.SessionOptions(); so.inter_op_num_threads = 1; so.intra_op_num_threads = 1
    so.execution_mode = ort.ExecutionMode.ORT_SEQUENTIAL
    so.graph_optimization_level = ort.GraphOptimizationLevel.ORT_ENABLE_ALL
    t0 = time.perf_counter(); sess = ort.InferenceSession(MODEL, sess_options=so); load_ms = (time.perf_counter() - t0) * 1000

    def score(x):
        x = x[-8 * SR:]
        x = np.pad(x, (8 * SR - len(x), 0))
        t1 = time.perf_counter()
        f = fx(x, sampling_rate=SR, return_tensors='np', padding='max_length', max_length=8 * SR, truncation=True, do_normalize=True)
        t2 = time.perf_counter()
        p = sess.run(None, {'input_features': f.input_features.astype(np.float32)})[0].item()
        return p, (t2 - t1) * 1000, (time.perf_counter() - t2) * 1000

    first = [score(np.zeros(SR, np.float32)) for _ in range(3)]
    result = {'model': os.path.basename(MODEL), 'model_sha256': hashlib.sha256(open(MODEL, 'rb').read()).hexdigest(),
              'session_load_ms': load_ms, 'cold_calls_ms': [a + b for _, a, b in first], 'scenarios': []}
    for name, parts, lang in scenarios():
        audio, words, labels, spans, end = build(parts)
        speech_rms = float(np.sqrt(np.mean(np.concatenate([audio[int(s * SR):int(e * SR)] for s, e, _ in spans]) ** 2)))
        for cond in ('clean', 'babble20', 'babble10'):
            x = mix(audio, cond, speech_rms).astype(np.float32)
            frames = [x[i:i + FRAME] for i in range(0, len(x) - FRAME + 1, FRAME)]
            rms = [float(np.sqrt(np.mean(f ** 2))) for f in frames]
            probs, fe, inf = [], [], []
            first_speech = int(spans[0][0] * 10)
            for i in range(len(frames)):
                t_end = (i + 1) * FRAME
                if i < first_speech or t_end / SR > end + 7.5:
                    probs.append(None); continue
                p, a, b = score(x[int(spans[0][0] * SR) - int(0.2 * SR): t_end])  # current turn + 200 ms pre-roll
                probs.append(round(p, 4)); fe.append(a); inf.append(b)
            result['scenarios'].append({'name': name, 'lang': lang, 'condition': cond, 'frameMs': 100, 'rms': rms,
                                        'words': words, 'labels': labels, 'speechEnd': round(end * 1000),
                                        'spans': [[round(s * 1000), round(e * 1000)] for s, e, _ in spans],
                                        'smartTurn': probs, 'featureMs': fe, 'inferenceMs': inf})
            print(name, cond, f'{np.median(inf):.1f}ms', flush=True)
    json.dump(result, open(os.path.join(HERE, 'fixtures', 'scenarios.json'), 'w', encoding='utf-8'), ensure_ascii=False)


if __name__ == '__main__':
    main()
