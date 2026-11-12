'use client';
import {useEffect} from 'react';
import {localizedMetadata,isPublicPage,type PageName} from './metadata-copy';
export function usePageMetadata(page:PageName|null,locale:'ar'|'en') {
 useEffect(()=>{if(!page)return;const data=localizedMetadata(page,locale);document.title=data.title;
  for(const [name,content] of Object.entries({description:data.description,robots:isPublicPage(page)?'index, follow':'noindex, nofollow'})){
   let tag=document.head.querySelector<HTMLMetaElement>(`meta[name="${name}"]`);if(!tag){tag=document.createElement('meta');tag.name=name;document.head.append(tag);}tag.content=content;
  }
 },[page,locale]);
}
