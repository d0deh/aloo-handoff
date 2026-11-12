import type {MetadataRoute} from 'next';
import {siteUrl} from './metadata-copy';
export default function sitemap():MetadataRoute.Sitemap{return ['/','/privacy','/terms'].map(path=>({url:new URL(path,siteUrl).href}));}
