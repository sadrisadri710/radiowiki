// Sites shown as tabs. Each user signs in to paid sites with their own account.
// `sitemap` + `itemPattern`: the site's public XML sitemap is read (links only, no page content)
// to fill the daily program pool. Sites without a usable sitemap, or whose robots.txt / terms
// disallow it (Radiopaedia, IMAIOS), get items only from the admin's list and users' reading lists.
export const SITES = [
  { id: 'imaios', name: 'IMAIOS', url: 'https://www.imaios.com/en' },
  { id: 'radiopaedia', name: 'Radiopaedia', url: 'https://radiopaedia.org/' },
  {
    id: 'evtoday', name: 'EVToday', url: 'https://evtoday.com/',
    sitemap: 'https://evtoday.com/sitemap.xml', itemPattern: '^https://evtoday\\.com/articles/[^/]+/[^/]+/?$', kind: 'article',
  },
  { id: 'radiologyassistant', name: 'Radiology Assistant', url: 'https://radiologyassistant.nl/' },
  { id: 'turkrad', name: 'TÜRKRAD', url: 'https://www.turkrad.org.tr/' },
  {
    id: 'ultrasoundcases', name: 'Ultrasoundcases', url: 'https://www.ultrasoundcases.info/',
    sitemap: 'https://www.ultrasoundcases.info/sitemap.xml', itemPattern: '^https://www\\.ultrasoundcases\\.info/[a-z0-9-]+-\\d+/?$', kind: 'article',
  },
];
