export const GALLERY = [
  { id: 'earthrise', name: 'Earthrise', credit: 'NASA / Bill Anders' },
  { id: 'bahamas', name: 'The Bahamas', credit: 'NASA / Samantha Cristoforetti' },
  { id: 'northern', name: 'Northern lights', credit: 'NASA / Expedition 53' },
  { id: 'southern', name: 'Southern lights', credit: 'NASA / Expedition 52' },
] as const;

export type GalleryId = (typeof GALLERY)[number]['id'];
