import data from '../data/sponsors.json';
import { parseSponsors, type SponsorData } from './sponsor-slots';

const files = import.meta.glob<string>('../assets/sponsors/*.{svg,png,webp}', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
const logos = Object.fromEntries(Object.entries(files).map(([path, url]) => [path.split('/').pop()!, url]));

export const repository = 'https://github.com/Saikomantisu/inspirary';
export const applyUrl = `${repository}/issues/new?template=sponsor-application.yml`;
export const sponsors = parseSponsors(data as SponsorData, logos);
