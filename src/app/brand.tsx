import {APP_NAME_AR,APP_NAME_EN} from '../core/settings';
import {markPaths,markViewBox,wordmarkPaths,wordmarkViewBox} from '../../scripts/brand-art.mjs';

type Props={locale?:'ar'|'en';kind?:'wordmark'|'icon';decorative?:boolean;className?:string};
export function Brand({locale='ar',kind='wordmark',decorative=false,className}:Props){
  return <svg className={['brand',`brand-${kind}`,className].filter(Boolean).join(' ')}
    viewBox={kind==='icon'?markViewBox:wordmarkViewBox} fill="currentColor" focusable="false"
    role={decorative?undefined:'img'} aria-hidden={decorative?true:undefined} aria-label={decorative?undefined:locale==='ar'?APP_NAME_AR:APP_NAME_EN}>
    {kind==='icon'?<><rect className="brand-background" width="512" height="512"/>
      <g transform="translate(256 256) scale(1.18) translate(-256 -256)"><g transform="translate(0 25)">
        {markPaths.map((path,index)=><path key={index} d={path.d} transform={path.transform} className={index===0?'brand-voice-a':'brand-voice-b'}/>)}
      </g></g></>:wordmarkPaths.map((path,index)=><path key={index} d={path.d} transform={path.transform}/>)}
  </svg>;
}
