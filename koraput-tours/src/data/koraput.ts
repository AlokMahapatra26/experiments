export interface ItineraryStop {
  label: string;
  image: string;
}

export interface ItineraryDay {
  day: string;
  title: string;
  details: string;
  stops: ItineraryStop[];
}

export interface TourPackage {
  slug: string;
  title: string;
  subtitle: string;
  duration: string;
  category: 'weekend' | 'circuit' | 'camping' | 'heritage';
  startingPrice: number;
  image: string;
  highlights: string[];
  inclusions: string[];
  exclusions: string[];
  itinerary: ItineraryDay[];
}

export const BRAND = {
  name: 'Koraput Trails',
  tagline: 'Local Stays, Private Cabs & On-Ground Hosts',
  phoneDisplay: '+91 78150 47203',
  phoneHref: 'tel:+917815047203',
  whatsappNumber: '917815047203',
  location: 'Koraput, Odisha',
  instagramHandle: '@koraput_scootyride',
  instagramUrl: 'https://www.instagram.com/koraput_scootyride/',
};

export const INSTAGRAM_EMBEDS = [
  {
    id: 'DdEvVNKP4vn',
    url: 'https://www.instagram.com/p/DdEvVNKP4vn/',
    embedUrl: 'https://www.instagram.com/p/DdEvVNKP4vn/embed/',
    title: 'Guest story from @koraput_scootyride',
  },
];

const STOP_PHOTOS = {
  pickup: 'https://images.unsplash.com/photo-1544620347-c4fd4a3d5957?auto=format&fit=crop&w=500&q=80',
  deomali: '/images/koraput-hills.jpg',
  talamali: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=500&q=80',
  kaliamali: 'https://images.unsplash.com/photo-1464822759023-fed622ff2c3b?auto=format&fit=crop&w=500&q=80',
  coffee: 'https://images.unsplash.com/photo-1447933601403-0c6688de566e?auto=format&fit=crop&w=500&q=80',
  raniDuduma: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=500&q=80',
  duduma: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=500&q=80',
  gupteshwar: 'https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=500&q=80',
  sabara: 'https://images.unsplash.com/photo-1582510003544-4d00b7f74220?auto=format&fit=crop&w=500&q=80',
  pine: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=500&q=80',
  temple: 'https://images.unsplash.com/photo-1561361058-c24cecae35ca?auto=format&fit=crop&w=500&q=80',
  museum: 'https://images.unsplash.com/photo-1566127444979-b3d2b654e3d7?auto=format&fit=crop&w=500&q=80',
  araku: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=500&q=80',
  borra: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=500&q=80',
  tirathgarh: 'https://images.unsplash.com/photo-1511497584788-876760111969?auto=format&fit=crop&w=500&q=80',
  chitrakote: 'https://images.unsplash.com/photo-1433086966358-54859d0ed716?auto=format&fit=crop&w=500&q=80',
  drop: 'https://images.unsplash.com/photo-1474487548417-781cb71495f3?auto=format&fit=crop&w=500&q=80',
};

export const PACKAGES: TourPackage[] = [
  {
    slug: 'koraput-scooty-ride-1n2d',
    title: 'Koraput Scooty Ride (2D/1N)',
    subtitle: 'A calm and refreshing start with scenic views and light exploration.',
    duration: '1 Night / 2 Days',
    category: 'weekend',
    startingPrice: 2999,
    image: '/images/koraput-hills.jpg',
    highlights: ['Deomali & Talamali', 'Kaliamali & Coffee Garden', 'Rani Duduma & Duduma', 'Gupteshwar & Pine Forests'],
    inclusions: [
      '1 night homestay accommodation',
      'Scooty / transport for all sightseeing & station pick/drop',
      'Guided activities & viewpoint stops',
    ],
    exclusions: [
      'Train or bus tickets to Koraput',
      'Meals & personal expenses',
      'Entry tickets at sightseeing spots',
    ],
    itinerary: [
      {
        day: 'Day 01',
        title: 'Deomali, Talamali, Kaliamali & Coffee Garden',
        details: 'Station Pickup · Homestay · Deomali · Talamali · Kaliamali · Coffee Garden · Homestay.',
        stops: [
          { label: 'Station Pickup', image: STOP_PHOTOS.pickup },
          { label: 'Deomali', image: STOP_PHOTOS.deomali },
          { label: 'Talamali', image: STOP_PHOTOS.talamali },
          { label: 'Kaliamali', image: STOP_PHOTOS.kaliamali },
          { label: 'Coffee Garden', image: STOP_PHOTOS.coffee },
        ],
      },
      {
        day: 'Day 02',
        title: 'Duduma, Gupteshwar & Pine Forests',
        details: 'Rani Duduma · Duduma Waterfall · Gupteshwar · Sabara Srikhetra · Pine Forests · Station Drop.',
        stops: [
          { label: 'Rani Duduma', image: STOP_PHOTOS.raniDuduma },
          { label: 'Duduma Waterfall', image: STOP_PHOTOS.duduma },
          { label: 'Gupteshwar', image: STOP_PHOTOS.gupteshwar },
          { label: 'Sabara Srikhetra', image: STOP_PHOTOS.sabara },
          { label: 'Pine Forests', image: STOP_PHOTOS.pine },
        ],
      },
    ],
  },
  {
    slug: 'koraput-scooty-ride-2n3d',
    title: 'Koraput Scooty Ride (3D/2N)',
    subtitle: 'Unrushed 3-day scooty trail across peaks, temples, waterfalls & tribal heritage.',
    duration: '2 Nights / 3 Days',
    category: 'weekend',
    startingPrice: 3999,
    image: 'https://images.unsplash.com/photo-1504280390367-361c6d9f38f4?auto=format&fit=crop&w=1200&q=80',
    highlights: ['Deomali, Talamali & Kaliamali', 'Hanuman Vatika & Sai Temple', 'Rani Duduma & Duduma', 'Gupteshwar & Tribal Museum'],
    inclusions: [
      '2 nights homestay accommodation',
      'Scooty / transport for all sightseeing & station pick/drop',
      'Guided activities & local host support',
    ],
    exclusions: [
      'Train or bus tickets to Koraput',
      'Meals & personal expenses',
      'Entry tickets at temples & waterfalls',
    ],
    itinerary: [
      {
        day: 'Day 01',
        title: 'Deomali, Talamali, Kaliamali & Coffee Garden',
        details: 'Station Pickup · Homestay · Deomali · Talamali · Kaliamali · Coffee Garden · Homestay.',
        stops: [
          { label: 'Station Pickup', image: STOP_PHOTOS.pickup },
          { label: 'Deomali', image: STOP_PHOTOS.deomali },
          { label: 'Talamali', image: STOP_PHOTOS.talamali },
          { label: 'Kaliamali', image: STOP_PHOTOS.kaliamali },
          { label: 'Coffee Garden', image: STOP_PHOTOS.coffee },
        ],
      },
      {
        day: 'Day 02',
        title: 'Temples & Duduma Waterfalls',
        details: 'Hanuman Vatika · Sai Temple · Kantabausani Temple · Rani Duduma · Duduma Waterfall · Homestay.',
        stops: [
          { label: 'Hanuman Vatika', image: STOP_PHOTOS.temple },
          { label: 'Sai Temple', image: STOP_PHOTOS.sabara },
          { label: 'Rani Duduma', image: STOP_PHOTOS.raniDuduma },
          { label: 'Duduma Waterfall', image: STOP_PHOTOS.duduma },
        ],
      },
      {
        day: 'Day 03',
        title: 'Gupteshwar, Pine Forests & Tribal Museum',
        details: 'Gupteshwar Temple · Pine Forests · Sabara Srikhetra · Koraput Tribal Museum · Station Drop.',
        stops: [
          { label: 'Gupteshwar Temple', image: STOP_PHOTOS.gupteshwar },
          { label: 'Pine Forests', image: STOP_PHOTOS.pine },
          { label: 'Sabara Srikhetra', image: STOP_PHOTOS.sabara },
          { label: 'Tribal Museum', image: STOP_PHOTOS.museum },
        ],
      },
    ],
  },
  {
    slug: 'koraput-araku-chitrakote-3n4d',
    title: 'Koraput, Araku & Chitrakote (4D/3N)',
    subtitle: 'Complete 4-day nature & adventure circuit across Odisha, Araku Valley & Bastar.',
    duration: '3 Nights / 4 Days',
    category: 'circuit',
    startingPrice: 5599,
    image: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=1200&q=80',
    highlights: ['Deomali, Talamali & Kaliamali', 'Duduma & Gupteshwar', 'Araku Valley & Borra Caves', 'Tirathgarh & Chitrakote'],
    inclusions: [
      '3 nights stay accommodation',
      'Comfortable travel with station pickup & drop',
      'Sightseeing, photo stops & nature adventure',
    ],
    exclusions: [
      'Train or flight tickets',
      'Food & meals',
      'Entry tickets at caves & waterfalls',
    ],
    itinerary: [
      {
        day: 'Day 01',
        title: 'Deomali, Talamali, Kaliamali & Coffee Garden',
        details: 'Station Pick Up · Deomali · Talamali · Kaliamali · Coffee Garden.',
        stops: [
          { label: 'Station Pick Up', image: STOP_PHOTOS.pickup },
          { label: 'Deomali', image: STOP_PHOTOS.deomali },
          { label: 'Talamali', image: STOP_PHOTOS.talamali },
          { label: 'Kaliamali', image: STOP_PHOTOS.kaliamali },
          { label: 'Coffee Garden', image: STOP_PHOTOS.coffee },
        ],
      },
      {
        day: 'Day 02',
        title: 'Duduma, Gupteshwar & Sabara Srikhetra',
        details: 'Rani Duduma · Duduma Waterfall · Gupteshwar · Sabara Srikhetra.',
        stops: [
          { label: 'Rani Duduma', image: STOP_PHOTOS.raniDuduma },
          { label: 'Duduma Waterfall', image: STOP_PHOTOS.duduma },
          { label: 'Gupteshwar', image: STOP_PHOTOS.gupteshwar },
          { label: 'Sabara Srikhetra', image: STOP_PHOTOS.sabara },
        ],
      },
      {
        day: 'Day 03',
        title: 'Araku Valley & Borra Caves',
        details: 'Scenic day excursion to Araku Valley & Borra Caves.',
        stops: [
          { label: 'Araku Valley', image: STOP_PHOTOS.araku },
          { label: 'Borra Caves', image: STOP_PHOTOS.borra },
        ],
      },
      {
        day: 'Day 04',
        title: 'Tirathgarh, Chitrakote & Departure',
        details: 'Tirathgarh Waterfall · Chitrakote Waterfall · Station Drop.',
        stops: [
          { label: 'Tirathgarh', image: STOP_PHOTOS.tirathgarh },
          { label: 'Chitrakote Waterfall', image: STOP_PHOTOS.chitrakote },
          { label: 'Station Drop', image: STOP_PHOTOS.drop },
        ],
      },
    ],
  },
];

export const PARTNER_STAYS = [
  {
    name: 'Deomali Eco Valley Resort',
    location: 'Pottangi · Near Deomali Base',
    tier: 'Premium Cottages',
    description: 'Wooden valley-facing cottages ideal for couples and families.',
    image: 'https://images.unsplash.com/photo-1587061949409-02df41d5e562?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Koraput Coffee Estate Homestay',
    location: 'Koraput Town · Quiet Greens',
    tier: 'Comfort Homestay',
    description: 'Quiet family rooms among coffee trees with home-cooked breakfast.',
    image: 'https://images.unsplash.com/photo-1566073771259-6a8506099945?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Kolab Lakeview Camp & Stays',
    location: 'Upper Kolab Reservoir',
    tier: 'Lakeside Glamping',
    description: 'Waterfront pitched tents and rooms with evening bonfire setups.',
    image: 'https://images.unsplash.com/photo-1523987355523-c7b5b0dd90a7?auto=format&fit=crop&w=900&q=80',
  },
];

export const DESTINATIONS = [
  {
    name: 'Deomali, Talamali & Kaliamali',
    tag: 'Sunrise Peaks & Coffee Gardens',
    image: '/images/koraput-hills.jpg',
  },
  {
    name: 'Rani Duduma & Duduma',
    tag: 'Cascading Waterfalls',
    image: 'https://images.unsplash.com/photo-1432405972618-c60b0225b8f9?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Gupteshwar & Sabara Srikhetra',
    tag: 'Temples, Caves & Pine Forests',
    image: 'https://images.unsplash.com/photo-1501785888041-af3ef285b470?auto=format&fit=crop&w=900&q=80',
  },
  {
    name: 'Araku, Borra & Chitrakote',
    tag: 'Valley, Caves & Bastar Falls',
    image: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=900&q=80',
  },
];

export const SERVICES = [
  {
    tag: '₹15 / km',
    title: 'Scooty & Bike Rentals',
    description: 'Well-maintained scooties & bikes for Deomali, Talamali, and Kaliamali rides.',
  },
  {
    tag: 'Pick & Drop',
    title: 'Private Cars & Cabs',
    description: 'Comfortable AC cars with station/airport pick-and-drop across Koraput.',
  },
  {
    tag: '24 × 7 Available',
    title: 'Hotels & Stays',
    description: 'Verified rooms, resorts, and homestays ready round-the-clock for any arrival.',
  },
];

export const TESTIMONIALS = [
  {
    quote: 'Everything from station pickup to the Deomali sunrise cab and homestay was handled smoothly with zero hidden charges.',
    author: 'Ananya & Family',
    trip: '2N/3D Deomali & Waterfalls',
  },
  {
    quote: 'Our coordinator Ramesh knew the exact viewpoints away from crowds and got us a great lakeside camp.',
    author: 'Subham Patnaik',
    trip: 'Kolab Camping & Deomali',
  },
  {
    quote: 'Having one local host handle both our hotel and cab made the entire Koraput circuit stress-free.',
    author: 'Karthik Rao',
    trip: '3N/4D Complete Circuit · Vizag',
  },
];

export const ROUTES = [
  {
    keys: ['visakhapatnam', 'vizag', 'vskp', 'andhra'],
    city: 'Visakhapatnam (Vizag)',
    distance: '215 km',
    duration: '4.5 – 5 hrs',
    bestWay: 'Cab or Vistadome Train',
    summary:
      'Drive up via Araku–Padua ghat roads, or take the morning Visakhapatnam–Kirandul Vistadome Express for scenic valley views.',
  },
  {
    keys: ['bhubaneswar', 'bbsr', 'khurda'],
    city: 'Bhubaneswar',
    distance: '500 km',
    duration: '10 – 11 hrs',
    bestWay: 'Overnight Train or Bus',
    summary:
      'Board the overnight Hirakhand Express (18447) directly to Koraput Jn., or take an overnight AC sleeper bus.',
  },
  {
    keys: ['puri'],
    city: 'Puri',
    distance: '540 km',
    duration: '11 – 12 hrs',
    bestWay: 'Overnight Train',
    summary:
      'Take the Hirakhand Express via Bhubaneswar straight to Koraput Jn., or connect via Visakhapatnam.',
  },
  {
    keys: ['cuttack'],
    city: 'Cuttack',
    distance: '525 km',
    duration: '11 hrs',
    bestWay: 'Overnight Train',
    summary:
      'Catch the overnight Hirakhand Express from Bhubaneswar/Cuttack or connect via Rayagada to Koraput.',
  },
  {
    keys: ['kolkata', 'howrah', 'calcutta', 'wb'],
    city: 'Kolkata (Howrah)',
    distance: '920 km',
    duration: '16 hrs train / 4.5 hrs + flight',
    bestWay: 'Flight to Vizag or Train',
    summary:
      'Fly to Visakhapatnam (1.5 hr) + 5 hr cab to Koraput, or take the Howrah–Jagdalpur Samaleswari Express directly to Koraput.',
  },
  {
    keys: ['hyderabad', 'hyd', 'secunderabad', 'telangana'],
    city: 'Hyderabad',
    distance: '730 km',
    duration: 'Flight + 5 hr cab',
    bestWay: 'Flight to Vizag + Cab',
    summary:
      'Fly to Visakhapatnam or Jagdalpur and take a private cab up the ghats, or take an overnight train to Vizag.',
  },
  {
    keys: ['raipur', 'chhattisgarh', 'bhilai'],
    city: 'Raipur',
    distance: '380 km',
    duration: '7.5 – 8 hrs',
    bestWay: 'Road via Jagdalpur',
    summary:
      'Scenic highway drive via Kanker & Jagdalpur (NH30/NH26), or fly Raipur → Jagdalpur (1 hr) + 2 hr cab.',
  },
  {
    keys: ['jagdalpur', 'bastar'],
    city: 'Jagdalpur',
    distance: '110 km',
    duration: '2.5 hrs',
    bestWay: 'Private Cab or Train',
    summary:
      'Short cross-border drive via Kotpad & Jeypore, or take the Kirandul–Visakhapatnam train.',
  },
  {
    keys: ['sambalpur', 'rourkela', 'jharsuguda'],
    city: 'Sambalpur / Western Odisha',
    distance: '450 km',
    duration: '9 – 10 hrs',
    bestWay: 'Samaleswari Express',
    summary:
      'Take the direct Samaleswari Express via Titlagarh & Rayagada straight into Koraput Jn.',
  },
  {
    keys: ['berhampur', 'brahmapur', 'ganjam'],
    city: 'Berhampur',
    distance: '320 km',
    duration: '6.5 – 7 hrs',
    bestWay: 'Cab or Bus via Rayagada',
    summary:
      'Direct road drive via Digapahandi & Rayagada, or board the Hirakhand Express from Brahmapur at night.',
  },
  {
    keys: ['bengaluru', 'bangalore', 'blr', 'chennai', 'delhi', 'mumbai', 'pune'],
    city: 'Metro Cities (Flight Hub)',
    distance: '215 km from Vizag Airport',
    duration: 'Flight + 5 hr cab',
    bestWay: 'Fly to Visakhapatnam (VTZ)',
    summary:
      'Fly into Visakhapatnam (VTZ) or Jagdalpur (JGB); our private cab picks you up directly from the airport.',
  },
];

