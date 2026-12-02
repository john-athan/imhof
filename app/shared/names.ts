// What a kind of place is called, from its OSM tag.
const N: Record<string, string> = {
  restaurant: "Restaurant", cafe: "Café", fast_food: "Imbiss", bar: "Bar", pub: "Kneipe", biergarten: "Biergarten", ice_cream: "Eisdiele", bakery: "Bäckerei", supermarket: "Supermarkt", convenience: "Laden", pharmacy: "Apotheke", hospital: "Krankenhaus", doctors: "Arztpraxis", dentist: "Zahnarztpraxis", clinic: "Klinik", veterinary: "Tierarztpraxis",
  bank: "Bank", atm: "Geldautomat", post_office: "Post", fuel: "Tankstelle", charging_station: "Ladestation", parking: "Parkplatz", bicycle_rental: "Leihräder", bicycle_parking: "Fahrradständer", car_rental: "Autovermietung", car_sharing: "Carsharing", taxi: "Taxistand", toilets: "Toilette", drinking_water: "Trinkwasser",
  museum: "Museum", theatre: "Theater", cinema: "Kino", gallery: "Galerie", artwork: "Kunstwerk", library: "Bibliothek", place_of_worship: "Gotteshaus", church: "Kirche", cathedral: "Dom", chapel: "Kapelle", castle: "Schloss", monument: "Denkmal", memorial: "Gedenkstätte", ruins: "Ruine", attraction: "Sehenswürdigkeit", viewpoint: "Aussichtspunkt", zoo: "Zoo", theme_park: "Freizeitpark", nightclub: "Club",
  hotel: "Hotel", hostel: "Hostel", guest_house: "Pension", apartment: "Ferienwohnung", camp_site: "Campingplatz", alpine_hut: "Berghütte", wilderness_hut: "Schutzhütte", school: "Schule", kindergarten: "Kindergarten", university: "Universität", college: "Hochschule", townhall: "Rathaus", police: "Polizei", fire_station: "Feuerwehr",
  park: "Park", garden: "Garten", playground: "Spielplatz", pitch: "Sportplatz", sports_centre: "Sportzentrum", swimming_pool: "Schwimmbad", stadium: "Stadion", fitness_centre: "Fitnessstudio", nature_reserve: "Naturschutzgebiet", peak: "Gipfel", saddle: "Sattel", water: "Gewässer", lake: "See", river: "Fluss", stream: "Bach", spring: "Quelle", waterfall: "Wasserfall", beach: "Strand", glacier: "Gletscher", cave_entrance: "Höhle", wood: "Wald", forest: "Wald", valley: "Tal",
  station: "Bahnhof", halt: "Haltepunkt", subway: "U-Bahn", subway_entrance: "U-Bahn-Zugang", tram_stop: "Tramhaltestelle", bus_stop: "Bushaltestelle", bus_station: "Busbahnhof", stop_position: "Haltestelle", platform: "Bahnsteig", aerodrome: "Flughafen", ferry_terminal: "Fähranleger",
  city: "Stadt", town: "Stadt", village: "Ort", hamlet: "Weiler", suburb: "Stadtteil", quarter: "Viertel", neighbourhood: "Viertel", borough: "Bezirk", state: "Land", country: "Land", county: "Landkreis", district: "Bezirk", island: "Insel", locality: "Flur", residential: "Straße", primary: "Straße", secondary: "Straße", tertiary: "Straße", unclassified: "Straße", service: "Weg", pedestrian: "Fußgängerzone", footway: "Fußweg", path: "Weg", track: "Feldweg", cycleway: "Radweg", motorway: "Autobahn", house: "Adresse", yes: "Gebäude", building: "Gebäude", apartments: "Wohnhaus",
  clothes: "Mode", shoes: "Schuhe", books: "Buchhandlung", hairdresser: "Friseur", florist: "Blumen", butcher: "Metzgerei", kiosk: "Kiosk", electronics: "Elektronik", bicycle: "Fahrradladen", beverages: "Getränkemarkt", chemist: "Drogerie", doityourself: "Baumarkt", furniture: "Möbel", jewelry: "Schmuck", optician: "Optiker", mall: "Einkaufszentrum", department_store: "Kaufhaus", sports: "Sportgeschäft", laundry: "Wäscherei", car_repair: "Autowerkstatt", stationery: "Schreibwaren", toys: "Spielwaren", greengrocer: "Obst und Gemüse", deli: "Feinkost", confectionery: "Süßwaren", wine: "Weinhandlung", alcohol: "Getränke", information: "Information", administrative: "Gebiet",
};
export const kindName = (value?: string, key?: string): string => (value && N[value]) || (key === "shop" ? "Geschäft" : key === "highway" ? "Straße" : key === "office" ? "Büro" : key === "building" ? "Gebäude" : key === "tourism" ? "Sehenswertes" : "Ort");
export const CATEGORIES: { id: string; name: string; icon: string; tags: string[]; color: string }[] = [
  { id: "essen", name: "Essen", icon: "restaurant", tags: ["amenity:restaurant", "amenity:fast_food", "amenity:biergarten"], color: "#d9702a" },
  { id: "cafe", name: "Café", icon: "cafe", tags: ["amenity:cafe", "shop:bakery", "amenity:ice_cream"], color: "#b5622c" },
  { id: "super", name: "Supermarkt", icon: "grocery", tags: ["shop:supermarket", "shop:convenience"], color: "#b98217" },
  { id: "bar", name: "Bars", icon: "beer", tags: ["amenity:bar", "amenity:pub", "amenity:nightclub"], color: "#a34d92" },
  { id: "apo", name: "Apotheke", icon: "pharmacy", tags: ["amenity:pharmacy"], color: "#c94b4b" },
  { id: "geld", name: "Geld", icon: "bank", tags: ["amenity:atm", "amenity:bank"], color: "#5d6f7d" },
  { id: "tank", name: "Tanken", icon: "fuel", tags: ["amenity:fuel"], color: "#3f78b5" },
  { id: "laden", name: "Ladesäulen", icon: "charging-station", tags: ["amenity:charging_station"], color: "#2d8a6a" },
  { id: "park", name: "Parken", icon: "parking", tags: ["amenity:parking"], color: "#3f78b5" },
  { id: "bahn", name: "Haltestellen", icon: "rail", tags: ["railway:station", "railway:tram_stop", "highway:bus_stop"], color: "#24548f" },
  { id: "hotel", name: "Hotels", icon: "lodging", tags: ["tourism:hotel", "tourism:hostel", "tourism:guest_house"], color: "#6a62c9" },
  { id: "sehen", name: "Sehenswertes", icon: "attraction", tags: ["tourism:museum", "tourism:attraction", "tourism:viewpoint", "historic:castle"], color: "#a34d92" },
  { id: "huette", name: "Hütten", icon: "shelter", tags: ["tourism:alpine_hut", "tourism:wilderness_hut"], color: "#8a5a33" },
  { id: "wc", name: "Toiletten", icon: "toilet", tags: ["amenity:toilets"], color: "#6f7c86" },
];
