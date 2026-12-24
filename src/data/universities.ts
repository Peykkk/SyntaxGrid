export interface UniversityEntry {
  name: string;
  short?: string;
  city?: string;
}

export const UNIVERSITIES_BY_COUNTRY: Record<string, UniversityEntry[]> = {
  Philippines: [
    { name: 'University of the Philippines Diliman', short: 'UPD', city: 'Quezon City' },
    { name: 'University of the Philippines Los Baños', short: 'UPLB', city: 'Laguna' },
    { name: 'University of the Philippines Manila', short: 'UPM', city: 'Manila' },
    { name: 'University of the Philippines Visayas', short: 'UPV', city: 'Iloilo' },
    { name: 'University of the Philippines Cebu', short: 'UP Cebu', city: 'Cebu City' },
    { name: 'University of the Philippines Baguio', short: 'UPB', city: 'Baguio' },
    { name: 'University of the Philippines Mindanao', short: 'UP Min', city: 'Davao City' },
    { name: 'Ateneo de Manila University', short: 'ADMU', city: 'Quezon City' },
    { name: 'De La Salle University', short: 'DLSU', city: 'Manila' },
    { name: 'University of Santo Tomas', short: 'UST', city: 'Manila' },
    { name: 'Mapúa University', short: 'MU', city: 'Manila' },
    { name: 'Polytechnic University of the Philippines', short: 'PUP', city: 'Manila' },
    { name: 'Far Eastern University', short: 'FEU', city: 'Manila' },
    { name: 'FEU Institute of Technology', short: 'FEU Tech', city: 'Manila' },
    { name: 'Adamson University', short: 'AdU', city: 'Manila' },
    { name: 'University of the East', short: 'UE', city: 'Manila' },
    { name: 'National University', short: 'NU', city: 'Manila' },
    { name: 'Technological Institute of the Philippines', short: 'TIP', city: 'Manila / QC' },
    { name: 'Technological University of the Philippines', short: 'TUP', city: 'Manila' },
    { name: 'De La Salle-College of Saint Benilde', short: 'DLS-CSB', city: 'Manila' },
    { name: 'Pamantasan ng Lungsod ng Maynila', short: 'PLM', city: 'Manila' },
    { name: 'Pamantasan ng Lungsod ng Valenzuela', short: 'PLV', city: 'Valenzuela' },
    { name: 'Pamantasan ng Lungsod ng Pasig', short: 'PLP', city: 'Pasig' },
    { name: 'University of Makati', short: 'UMak', city: 'Makati' },
    { name: 'Rizal Technological University', short: 'RTU', city: 'Mandaluyong' },
    { name: 'Philippine Normal University', short: 'PNU', city: 'Manila' },
    { name: 'San Beda University', short: 'SBU', city: 'Manila' },
    { name: 'Colegio de San Juan de Letran', short: 'CSJL', city: 'Manila' },
    { name: 'Lyceum of the Philippines University', short: 'LPU', city: 'Manila / Cavite' },
    { name: 'Jose Rizal University', short: 'JRU', city: 'Mandaluyong' },
    { name: 'Centro Escolar University', short: 'CEU', city: 'Manila' },
    { name: 'Arellano University', short: 'AU', city: 'Manila' },
    { name: 'Emilio Aguinaldo College', short: 'EAC', city: 'Manila' },
    { name: 'Miriam College', short: 'MC', city: 'Quezon City' },
    { name: 'New Era University', short: 'NEU', city: 'Quezon City' },
    { name: 'Our Lady of Fatima University', short: 'OLFU', city: 'Valenzuela / QC' },
    { name: 'University of Perpetual Help System DALTA', short: 'UPHSD', city: 'Las Piñas' },
    { name: 'Asia Pacific College', short: 'APC', city: 'Makati' },
    { name: 'Enderun Colleges', short: 'Enderun', city: 'Taguig' },
    { name: 'iACADEMY', short: 'iACADEMY', city: 'Makati' },
    { name: 'STI College', short: 'STI', city: 'Nationwide' },
    { name: 'AMA University', short: 'AMAU', city: 'Quezon City' },
    { name: 'Bulacan State University', short: 'BulSU', city: 'Malolos' },
    { name: 'Cavite State University', short: 'CvSU', city: 'Indang' },
    { name: 'Batangas State University', short: 'BatStateU', city: 'Batangas City' },
    { name: 'Laguna State Polytechnic University', short: 'LSPU', city: 'Laguna' },
    { name: 'Southern Luzon State University', short: 'SLSU', city: 'Quezon' },
    { name: 'Central Luzon State University', short: 'CLSU', city: 'Nueva Ecija' },
    { name: 'Nueva Ecija University of Science and Technology', short: 'NEUST', city: 'Cabanatuan' },
    { name: 'Tarlac State University', short: 'TSU', city: 'Tarlac City' },
    { name: 'Holy Angel University', short: 'HAU', city: 'Angeles City' },
    { name: 'Don Honorio Ventura State University', short: 'DHVSU', city: 'Pampanga' },
    { name: 'Pampanga State Agricultural University', short: 'PSAU', city: 'Magalang' },
    { name: 'Pangasinan State University', short: 'PSU', city: 'Lingayen' },
    { name: 'Saint Louis University', short: 'SLU', city: 'Baguio' },
    { name: 'University of Baguio', short: 'UB', city: 'Baguio' },
    { name: 'Benguet State University', short: 'BSU', city: 'La Trinidad' },
    { name: 'Mariano Marcos State University', short: 'MMSU', city: 'Ilocos Norte' },
    { name: 'Don Mariano Marcos Memorial State University', short: 'DMMMSU', city: 'La Union' },
    { name: 'Isabela State University', short: 'ISU', city: 'Isabela' },
    { name: 'Cagayan State University', short: 'CSU', city: 'Tuguegarao' },
    { name: 'Bicol University', short: 'BU', city: 'Legazpi' },
    { name: 'Ateneo de Naga University', short: 'AdNU', city: 'Naga City' },
    { name: 'Palawan State University', short: 'PSU-Palawan', city: 'Puerto Princesa' },
    { name: 'University of San Carlos', short: 'USC', city: 'Cebu City' },
    { name: 'Cebu Institute of Technology – University', short: 'CIT-U', city: 'Cebu City' },
    { name: 'Cebu Normal University', short: 'CNU', city: 'Cebu City' },
    { name: 'University of San Jose-Recoletos', short: 'USJ-R', city: 'Cebu City' },
    { name: 'University of Cebu', short: 'UC', city: 'Cebu City' },
    { name: 'Silliman University', short: 'SU', city: 'Dumaguete' },
    { name: 'Central Philippine University', short: 'CPU', city: 'Iloilo City' },
    { name: 'West Visayas State University', short: 'WVSU', city: 'Iloilo City' },
    { name: 'Visayas State University', short: 'VSU', city: 'Baybay' },
    { name: 'Leyte Normal University', short: 'LNU', city: 'Tacloban' },
    { name: 'Eastern Visayas State University', short: 'EVSU', city: 'Tacloban' },
    { name: 'Ateneo de Davao University', short: 'AdDU', city: 'Davao City' },
    { name: 'University of Mindanao', short: 'UM', city: 'Davao City' },
    { name: 'University of Southeastern Philippines', short: 'USeP', city: 'Davao City' },
    { name: 'Xavier University – Ateneo de Cagayan', short: 'XU', city: 'Cagayan de Oro' },
    { name: 'University of Science and Technology of Southern Philippines', short: 'USTP', city: 'Cagayan de Oro' },
    { name: 'Mindanao State University – Iligan Institute of Technology', short: 'MSU-IIT', city: 'Iligan City' },
    { name: 'Mindanao State University – Main Campus', short: 'MSU', city: 'Marawi' },
    { name: 'Caraga State University', short: 'CSU-Caraga', city: 'Butuan' },
    { name: 'Western Mindanao State University', short: 'WMSU', city: 'Zamboanga City' },
  ],
  'United States': [
    { name: 'Massachusetts Institute of Technology', short: 'MIT', city: 'Cambridge, MA' },
    { name: 'Stanford University', short: 'Stanford', city: 'Stanford, CA' },
    { name: 'Harvard University', short: 'Harvard', city: 'Cambridge, MA' },
    { name: 'University of California, Berkeley', short: 'UC Berkeley', city: 'Berkeley, CA' },
    { name: 'Carnegie Mellon University', short: 'CMU', city: 'Pittsburgh, PA' },
    { name: 'California Institute of Technology', short: 'Caltech', city: 'Pasadena, CA' },
    { name: 'Georgia Institute of Technology', short: 'Georgia Tech', city: 'Atlanta, GA' },
    { name: 'University of Illinois Urbana-Champaign', short: 'UIUC', city: 'Champaign, IL' },
    { name: 'University of Washington', short: 'UW', city: 'Seattle, WA' },
    { name: 'University of Michigan', short: 'UMich', city: 'Ann Arbor, MI' },
    { name: 'Cornell University', short: 'Cornell', city: 'Ithaca, NY' },
    { name: 'Columbia University', short: 'Columbia', city: 'New York, NY' },
    { name: 'New York University', short: 'NYU', city: 'New York, NY' },
    { name: 'University of Texas at Austin', short: 'UT Austin', city: 'Austin, TX' },
    { name: 'University of California, Los Angeles', short: 'UCLA', city: 'Los Angeles, CA' },
    { name: 'University of California, San Diego', short: 'UCSD', city: 'San Diego, CA' },
    { name: 'Purdue University', short: 'Purdue', city: 'West Lafayette, IN' },
    { name: 'Arizona State University', short: 'ASU', city: 'Tempe, AZ' },
  ],
  Canada: [
    { name: 'University of Toronto', short: 'U of T', city: 'Toronto' },
    { name: 'University of Waterloo', short: 'UW', city: 'Waterloo' },
    { name: 'University of British Columbia', short: 'UBC', city: 'Vancouver' },
    { name: 'McGill University', short: 'McGill', city: 'Montreal' },
    { name: 'University of Alberta', short: 'UAlberta', city: 'Edmonton' },
    { name: 'Simon Fraser University', short: 'SFU', city: 'Burnaby' },
    { name: 'McMaster University', short: 'McMaster', city: 'Hamilton' },
  ],
  'United Kingdom': [
    { name: 'University of Oxford', short: 'Oxford', city: 'Oxford' },
    { name: 'University of Cambridge', short: 'Cambridge', city: 'Cambridge' },
    { name: 'Imperial College London', short: 'Imperial', city: 'London' },
    { name: 'University College London', short: 'UCL', city: 'London' },
    { name: 'University of Edinburgh', short: 'Edinburgh', city: 'Edinburgh' },
    { name: 'University of Manchester', short: 'Manchester', city: 'Manchester' },
    { name: 'King\'s College London', short: 'KCL', city: 'London' },
  ],
  Singapore: [
    { name: 'National University of Singapore', short: 'NUS', city: 'Singapore' },
    { name: 'Nanyang Technological University', short: 'NTU', city: 'Singapore' },
    { name: 'Singapore Management University', short: 'SMU', city: 'Singapore' },
    { name: 'Singapore University of Technology and Design', short: 'SUTD', city: 'Singapore' },
    { name: 'Singapore Institute of Technology', short: 'SIT', city: 'Singapore' },
  ],
  Japan: [
    { name: 'University of Tokyo', short: 'UTokyo', city: 'Tokyo' },
    { name: 'Kyoto University', short: 'KyotoU', city: 'Kyoto' },
    { name: 'Institute of Science Tokyo', short: 'Science Tokyo', city: 'Tokyo' },
    { name: 'Osaka University', short: 'OsakaU', city: 'Osaka' },
    { name: 'Waseda University', short: 'Waseda', city: 'Tokyo' },
    { name: 'Keio University', short: 'Keio', city: 'Tokyo' },
  ],
  Australia: [
    { name: 'University of Melbourne', short: 'UniMelb', city: 'Melbourne' },
    { name: 'University of Sydney', short: 'USyd', city: 'Sydney' },
    { name: 'UNSW Sydney', short: 'UNSW', city: 'Sydney' },
    { name: 'Australian National University', short: 'ANU', city: 'Canberra' },
    { name: 'Monash University', short: 'Monash', city: 'Melbourne' },
    { name: 'University of Queensland', short: 'UQ', city: 'Brisbane' },
  ],
  India: [
    { name: 'Indian Institute of Technology Bombay', short: 'IIT Bombay', city: 'Mumbai' },
    { name: 'Indian Institute of Technology Delhi', short: 'IIT Delhi', city: 'New Delhi' },
    { name: 'Indian Institute of Technology Madras', short: 'IIT Madras', city: 'Chennai' },
    { name: 'Indian Institute of Science', short: 'IISc', city: 'Bengaluru' },
    { name: 'BITS Pilani', short: 'BITS', city: 'Pilani' },
    { name: 'NIT Trichy', short: 'NITT', city: 'Tiruchirappalli' },
  ],
  Germany: [
    { name: 'Technical University of Munich', short: 'TUM', city: 'Munich' },
    { name: 'RWTH Aachen University', short: 'RWTH', city: 'Aachen' },
    { name: 'Karlsruhe Institute of Technology', short: 'KIT', city: 'Karlsruhe' },
    { name: 'Ludwig Maximilian University of Munich', short: 'LMU', city: 'Munich' },
    { name: 'Humboldt University of Berlin', short: 'HU Berlin', city: 'Berlin' },
  ],
  'South Korea': [
    { name: 'Seoul National University', short: 'SNU', city: 'Seoul' },
    { name: 'KAIST', short: 'KAIST', city: 'Daejeon' },
    { name: 'POSTECH', short: 'POSTECH', city: 'Pohang' },
    { name: 'Yonsei University', short: 'Yonsei', city: 'Seoul' },
    { name: 'Korea University', short: 'KU', city: 'Seoul' },
  ],
  Malaysia: [
    { name: 'Universiti Malaya', short: 'UM', city: 'Kuala Lumpur' },
    { name: 'Universiti Teknologi Malaysia', short: 'UTM', city: 'Skudai' },
    { name: 'Universiti Sains Malaysia', short: 'USM', city: 'Penang' },
    { name: 'Universiti Putra Malaysia', short: 'UPM', city: 'Serdang' },
    { name: 'Monash University Malaysia', short: 'MUM', city: 'Subang Jaya' },
  ],
  Indonesia: [
    { name: 'University of Indonesia', short: 'UI', city: 'Depok' },
    { name: 'Bandung Institute of Technology', short: 'ITB', city: 'Bandung' },
    { name: 'Gadjah Mada University', short: 'UGM', city: 'Yogyakarta' },
    { name: 'BINUS University', short: 'BINUS', city: 'Jakarta' },
  ],
  Vietnam: [
    { name: 'Hanoi University of Science and Technology', short: 'HUST', city: 'Hanoi' },
    { name: 'VNU University of Engineering and Technology', short: 'VNU-UET', city: 'Hanoi' },
    { name: 'Ho Chi Minh City University of Technology', short: 'HCMUT', city: 'Ho Chi Minh City' },
    { name: 'FPT University', short: 'FPT', city: 'Hanoi / HCMC' },
  ],
  Thailand: [
    { name: 'Chulalongkorn University', short: 'CU', city: 'Bangkok' },
    { name: 'Mahidol University', short: 'MU', city: 'Nakhon Pathom' },
    { name: 'Kasetsart University', short: 'KU', city: 'Bangkok' },
    { name: 'KMUTT', short: 'KMUTT', city: 'Bangkok' },
  ],
  China: [
    { name: 'Tsinghua University', short: 'Tsinghua', city: 'Beijing' },
    { name: 'Peking University', short: 'PKU', city: 'Beijing' },
    { name: 'Fudan University', short: 'Fudan', city: 'Shanghai' },
    { name: 'Shanghai Jiao Tong University', short: 'SJTU', city: 'Shanghai' },
    { name: 'Zhejiang University', short: 'ZJU', city: 'Hangzhou' },
  ],
  'Hong Kong': [
    { name: 'University of Hong Kong', short: 'HKU', city: 'Hong Kong' },
    { name: 'Chinese University of Hong Kong', short: 'CUHK', city: 'Hong Kong' },
    { name: 'HKUST', short: 'HKUST', city: 'Hong Kong' },
  ],
  Taiwan: [
    { name: 'National Taiwan University', short: 'NTU', city: 'Taipei' },
    { name: 'National Tsing Hua University', short: 'NTHU', city: 'Hsinchu' },
    { name: 'National Yang Ming Chiao Tung University', short: 'NYCU', city: 'Hsinchu' },
  ],
  'New Zealand': [
    { name: 'University of Auckland', short: 'UoA', city: 'Auckland' },
    { name: 'University of Otago', short: 'Otago', city: 'Dunedin' },
    { name: 'Victoria University of Wellington', short: 'VUW', city: 'Wellington' },
  ],
  'United Arab Emirates': [
    { name: 'Khalifa University', short: 'KU', city: 'Abu Dhabi' },
    { name: 'United Arab Emirates University', short: 'UAEU', city: 'Al Ain' },
    { name: 'American University of Sharjah', short: 'AUS', city: 'Sharjah' },
  ],
  'Saudi Arabia': [
    { name: 'King Fahd University of Petroleum & Minerals', short: 'KFUPM', city: 'Dhahran' },
    { name: 'King Saud University', short: 'KSU', city: 'Riyadh' },
    { name: 'KAUST', short: 'KAUST', city: 'Thuwal' },
  ],
};

export function getUniversitiesForCountry(country: string): UniversityEntry[] {
  const normalized = country.trim().toLowerCase();
  if (!normalized) return [];
  const matchKey = Object.keys(UNIVERSITIES_BY_COUNTRY).find(
    (k) => k.toLowerCase() === normalized
  );
  return matchKey ? UNIVERSITIES_BY_COUNTRY[matchKey] : [];
}

export function filterUniversities(
  country: string,
  query: string,
  limit = 14
): UniversityEntry[] {
  const list = getUniversitiesForCountry(country);
  const q = query.trim().toLowerCase();
  if (!q) return list.slice(0, limit);
  return list
    .filter(
      (u) =>
        u.name.toLowerCase().includes(q) ||
        (u.short && u.short.toLowerCase().includes(q)) ||
        (u.city && u.city.toLowerCase().includes(q))
    )
    .slice(0, limit);
}
