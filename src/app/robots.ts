import type {MetadataRoute} from 'next';
import {siteUrl} from './metadata-copy';
export default function robots():MetadataRoute.Robots{return {rules:{userAgent:'*',allow:['/','/privacy','/terms'],disallow:['/api/','/debug','/settings','/offline.html']},sitemap:`${siteUrl}/sitemap.xml`};}
