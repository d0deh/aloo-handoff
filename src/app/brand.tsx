import {APP_NAME_AR,APP_NAME_EN} from '../core/settings';
import {iconScale,markCrop,markPaths,markViewBox} from '../../scripts/brand-art.mjs';

type Props={locale?:'ar'|'en';kind?:'wordmark'|'icon';decorative?:boolean;className?:string};
const halves=markPaths.map((path,index)=><path key={index} d={path.d} className={index===0?'brand-voice-a':'brand-voice-b'}/>);
export function Brand({locale='ar',kind='wordmark',decorative=false,className}:Props){
  const name=locale==='ar'?APP_NAME_AR:APP_NAME_EN;
  const label={role:decorative?undefined:'img','aria-hidden':decorative?true:undefined,'aria-label':decorative?undefined:name} as const;
  const classes=['brand',`brand-${kind}`,className].filter(Boolean).join(' ');
  if(kind==='icon')return <svg className={classes} viewBox={markViewBox} focusable="false" {...label}>
    <rect className="brand-background" width="512" height="512"/>
    <g transform={`translate(256 256) scale(${iconScale}) translate(-256 -256)`}>{halves}</g>
  </svg>;
  return <span className={classes} lang={locale} dir={locale==='ar'?'rtl':'ltr'} {...label}>
    <svg className="brand-mark" viewBox={markCrop} focusable="false" aria-hidden="true">{halves}</svg>
    <span aria-hidden="true">{name}</span>
  </span>;
}
