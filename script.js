const searchBtn = document.getElementById('search-btn');
const randomBtn = document.getElementById('random-btn');
const cityInput = document.getElementById('city-input');
const statusEl = document.getElementById('status');

const headingEl = document.getElementById('snapshot-heading');
const locationLineEl = document.getElementById('location-line');
const weatherBadgeEl = document.getElementById('weather-badge');
const temperatureEl = document.getElementById('temperature');
const conditionEl = document.getElementById('condition');
const latitudeEl = document.getElementById('latitude');
const longitudeEl = document.getElementById('longitude');
const regionEl = document.getElementById('region');
const humidityEl = document.getElementById('humidity');
const windEl = document.getElementById('wind');
const feelsLikeEl = document.getElementById('feels-like');

const trackTitleEl = document.getElementById('track-title');
const trackArtistEl = document.getElementById('track-artist');
const trackVibeEl = document.getElementById('track-vibe');
const moodPillEl = document.getElementById('mood-pill');
const matchReasonEl = document.getElementById('match-reason');
const albumArtEl = document.getElementById('album-art');
const albumFallbackEl = document.getElementById('album-fallback');
const trackPreviewEl = document.getElementById('track-preview');


const GEOCODE_URL = 'https://cse2004.com/api/geocode';
const WEATHER_URL = 'https://cse2004.com/api/weather';
const WEATHER_FALLBACK_URL = 'https://api.open-meteo.com/v1/forecast';
const REVERSE_URL = 'https://api.bigdatacloud.net/data/reverse-geocode-client';
const MUSIC_SEARCH_URL = 'https://itunes.apple.com/search';

const surprisePlaces = [
  'San Sebastián',
  'Kyoto',
  'Marrakesh',
  'Lisbon',
  'Cartagena',
  'Cape Town',
  'Oaxaca',
  'Copenhagen'
];

const usedTracks = new Set(); // Track previously selected songs

searchBtn.addEventListener('click', handleSearch);
randomBtn.addEventListener('click', handleRandomPlace);
cityInput.addEventListener('keydown', (event) => {
  if (event.key === 'Enter') {
    event.preventDefault();
    handleSearch();
  }
});

albumArtEl.addEventListener('error', () => {
  albumArtEl.style.display = 'none';
  albumFallbackEl.style.display = 'grid';
});

initializeApp();

function initializeApp() {
  restoreLastDestination();
  setStatus('Enter a destination or use Surprise me to generate a travel snapshot.');
}

function restoreLastDestination() {
  try {
    const savedDestination = localStorage.getItem(LAST_DESTINATION_KEY);
    if (savedDestination) {
      cityInput.value = savedDestination;
    }
  } catch (error) {
    console.warn('Unable to restore previous destination from localStorage.', error);
  }
}

function rememberDestination(query) {
  try {
    localStorage.setItem(LAST_DESTINATION_KEY, query);
  } catch (error) {
    console.warn('Unable to save destination to localStorage.', error);
  }
}

async function handleSearch() {
  const query = cityInput.value.trim();

  if (!query) {
    setStatus('Please enter a destination first.', 'error');
    cityInput.focus();
    return;
  }

  await loadSnapshotFromSearch(query);
}

async function handleRandomPlace() {
  fireConfetti(randomBtn);
  const place = surprisePlaces[Math.floor(Math.random() * surprisePlaces.length)];
  cityInput.value = place;
  await loadSnapshotFromSearch(place);
}

function fireConfetti(target) {
  const colors = ['#ff8b5c', '#ffde59', '#45b0ff', '#7fda9c', '#ff93e1'];
  const rect = target.getBoundingClientRect();

  for (let i = 0; i < 12; i += 1) {
    const piece = document.createElement('span');
    piece.className = 'confetti-piece';
    const size = 6 + Math.random() * 6;
    const offsetX = rect.left + rect.width * Math.random();
    const offsetY = rect.top + rect.height * 0.5;
    const travelX = (Math.random() - 0.5) * 140;
    const travelY = -120 - Math.random() * 80;

    piece.style.width = `${size}px`;
    piece.style.height = `${size}px`;
    piece.style.left = `${offsetX}px`;
    piece.style.top = `${offsetY}px`;
    piece.style.background = colors[Math.floor(Math.random() * colors.length)];
    piece.style.setProperty('--tx', `${travelX}px`);
    piece.style.setProperty('--ty', `${travelY}px`);

    document.body.appendChild(piece);
    setTimeout(() => piece.remove(), 950);
  }
}

async function loadSnapshotFromSearch(query) {
  rememberDestination(query);
  setLoading(true);
  setStatus(`Looking up ${query} and curating a soundtrack...`);

  try {
    const place = await geocodePlace(query);
    const weather = await fetchWeather(place.latitude, place.longitude);
    const soundtrack = await fetchTravelSoundtrack(place, weather);

    renderSnapshot(place, weather, soundtrack);
    setStatus(`Snapshot ready for ${place.name}.`, 'success');
  } catch (error) {
    console.error(error);
    setStatus(error.message || 'Something went wrong while loading that destination.', 'error');
  } finally {
    setLoading(false);
  }
}

async function geocodePlace(query) {
  const response = await fetch(`${GEOCODE_URL}?address=${encodeURIComponent(query)}`);
  if (!response.ok) {
    throw new Error(`Geocoding failed with status ${response.status}.`);
  }

  const data = await response.json();
  const result = data?.results?.[0];
  const location = result?.geometry?.location;

  if (!location || location.lat == null || location.lng == null) {
    throw new Error('I could not find that place. Try a city and country or a more specific destination.');
  }

  const components = extractAddressPieces(result.address_components || []);
  const labelParts = [components.city, components.region, components.country].filter(Boolean);

  return {
    name: components.city || result.formatted_address || query,
    fullLabel: result.formatted_address || labelParts.join(', ') || query,
    region: components.region || components.country || 'Unknown region',
    country: components.country || 'Unknown country',
    latitude: location.lat,
    longitude: location.lng
  };
}

async function reverseGeocode(latitude, longitude) {
  const response = await fetch(
    `${REVERSE_URL}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&localityLanguage=en`
  );

  if (!response.ok) {
    throw new Error(`Reverse geocoding failed with status ${response.status}.`);
  }

  const data = await response.json();

  const city = data?.city || data?.locality || data?.principalSubdivision || 'Current location';
  const region = data?.principalSubdivision || data?.countryName || 'Unknown region';
  const country = data?.countryName || 'Unknown country';
  const labelParts = [data?.locality, data?.city, data?.principalSubdivision, data?.countryName]
    .filter(Boolean)
    .filter((value, index, array) => array.indexOf(value) === index);

  return {
    name: city,
    fullLabel: labelParts.join(', ') || 'Current location',
    region,
    country,
    latitude,
    longitude
  };
}

async function fetchWeather(latitude, longitude) {
  try {
    // Try primary weather API first
    const response = await fetch(
      `${WEATHER_URL}?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}`
    );

    if (response.ok) {
      const data = await response.json();
      const temperature = data?.temperature?.degrees;
      const unit = data?.temperature?.unit;
      const description = data?.weatherCondition?.description?.text;
      const humidity = data?.relativeHumidity;
      const wind = data?.wind?.speed?.value;
      const windUnit = data?.wind?.speed?.unit;
      const feelsLike = data?.feelsLikeTemperature?.degrees;
      const feelsLikeUnit = data?.feelsLikeTemperature?.unit;

      if (temperature != null || description) {
        return {
          temperature,
          temperatureUnit: unit || 'F',
          description: description || 'Current conditions unavailable',
          humidity,
          humidityUnit: '%',
          wind,
          windUnit: windUnit || 'mph',
          feelsLike,
          feelsLikeUnit: feelsLikeUnit || unit || 'F',
          emoji: pickWeatherEmoji(description)
        };
      }
    }
  } catch (error) {
    console.warn('Primary weather API failed, trying fallback:', error);
  }

  // Fallback to Open-Meteo if primary fails
  try {
    const fallbackResponse = await fetch(
      `${WEATHER_FALLBACK_URL}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,weather_code,apparent_temperature,wind_speed_10m&temperature_unit=fahrenheit`
    );

    if (!fallbackResponse.ok) {
      throw new Error(`Fallback weather lookup failed with status ${fallbackResponse.status}.`);
    }

    const fallbackData = await fallbackResponse.json();
    const current = fallbackData?.current;

    if (!current) {
      throw new Error('Weather data was unavailable for that place.');
    }

    const temperature = current.temperature_2m;
    const humidity = current.relative_humidity_2m;
    const feelsLike = current.apparent_temperature;
    const wind = current.wind_speed_10m;
    const weatherCode = current.weather_code;
    const description = getWeatherDescription(weatherCode);

    return {
      temperature,
      temperatureUnit: 'F',
      description: description || 'Current conditions',
      humidity,
      humidityUnit: '%',
      wind,
      windUnit: 'mph',
      feelsLike,
      feelsLikeUnit: 'F',
      emoji: pickWeatherEmoji(description)
    };
  } catch (error) {
    console.error('Both weather APIs failed:', error);
    throw new Error('Weather data was unavailable for that place. Please try another location.');
  }
}

async function fetchTravelSoundtrack(place, weather) {
  const mood = inferMood(place, weather);
  const queries = buildTrackQueries(place, mood);

  for (const query of queries) {
    const track = await searchTrack(query, usedTracks);
    if (track) {
      // Add the selected track to the used set
      usedTracks.add(`${track.trackName}|${track.artistName}`);
      const matchReason = buildMatchReason(place, weather, track, mood);

      return {
        ...track,
        mood: mood.label,
        vibeLine: mood.vibeLine,
        matchReason,
        palette: mood.palette
      };
    }
  }

  return {
    trackName: `${place.name} Daydream`,
    artistName: 'Travel Snapshot Mix',
    previewUrl: '',
    artworkUrl: '',
    mood: mood.label,
    vibeLine: mood.vibeLine,
    matchReason: `${mood.reason} A playable preview was not available, but this soundtrack still reflects the mood and weather of ${place.name}.`,
    palette: mood.palette
  };
}

function inferMood(place, weather) {
  const description = String(weather?.description || '').toLowerCase();
  const temp = Number(weather?.temperature);
  const placeText = `${place?.name || ''} ${place?.region || ''} ${place?.country || ''}`.toLowerCase();

  if (/rain|drizzle|storm|thunder|shower/.test(description)) {
    return {
      label: 'moody night drive',
      vibeLine: 'Soft neon, rain on the window, and a song that makes the city feel cinematic.',
      reason: `The weather feels rainy and atmospheric in ${place.name}, so the soundtrack leans reflective and late-night.`,
      keywords: ['indie chill', 'dream pop', 'night drive'],
      palette: ['#2d3956', '#6e82a6', '#dcc7b0']
    };
  }

  if (/snow|ice/.test(description)) {
    return {
      label: 'crisp winter wander',
      vibeLine: 'Cool air, bright light, and a track with a clean open feel.',
      reason: `Cold conditions in ${place.name} called for something airy, calm, and bright.`,
      keywords: ['ambient pop', 'indie folk', 'winter acoustic'],
      palette: ['#dfe8f4', '#9eb6d0', '#5a6f87']
    };
  }

  if (/clear|sun/.test(description) && !Number.isNaN(temp) && temp >= 78) {
    return {
      label: 'sunny coastal energy',
      vibeLine: 'Warm light, movement, and a feel-good track you would play with the windows down.',
      reason: `Warm, sunny weather in ${place.name} pushed the match toward something upbeat and bright.`,
      keywords: ['summer pop', 'tropical house', 'feel good'],
      palette: ['#ffd27a', '#ff9f6b', '#7ecad7']
    };
  }

  if (/clear|sun/.test(description)) {
    return {
      label: 'golden hour stroll',
      vibeLine: 'Clear skies, easy pace, and a soundtrack that feels like wandering with no plans.',
      reason: `Clear weather in ${place.name} felt best matched with something warm, melodic, and relaxed.`,
      keywords: ['indie pop', 'sunset vibes', 'chill pop'],
      palette: ['#f5c38a', '#dd8b73', '#7867a8']
    };
  }

  if (/beach|coast|bay|sea|ocean|island|port|harbor|harbour/.test(placeText)) {
    return {
      label: 'salt-air escape',
      vibeLine: 'Ocean breeze, slower time, and a track that feels playful and open.',
      reason: `The destination reads like a coastal place, so the soundtrack leans breezy and carefree.`,
      keywords: ['beach chill', 'surf indie', 'tropical pop'],
      palette: ['#8ad5e2', '#4fa3c8', '#f7c97a']
    };
  }

  if (/tokyo|seoul|new york|london|paris|madrid|barcelona|rome|berlin|chicago|miami/.test(placeText)) {
    return {
      label: 'city pulse',
      vibeLine: 'Fast sidewalks, glowing signs, and a song with motion built into it.',
      reason: `The destination feels urban and energetic, so the app picked a more rhythmic city soundtrack direction.`,
      keywords: ['electro pop', 'alt dance', 'city pop'],
      palette: ['#8960ff', '#ff7fa9', '#1f274f']
    };
  }

  return {
    label: 'wander mode',
    vibeLine: 'A versatile travel track for exploring somewhere new without overthinking it.',
    reason: `This match blends the destination and current conditions into an easygoing travel vibe.`,
    keywords: ['travel vibes', 'indie pop', 'chill roadtrip'],
    palette: ['#d8b48b', '#b86f62', '#667c8d']
  };
}

function buildTrackQueries(place, mood) {
  const region = place?.region ? ` ${place.region}` : '';
  return [
    `${place.name}${region} ${mood.keywords[0]}`,
    `${place.name} travel soundtrack ${mood.keywords[1]}`,
    `${mood.keywords[2]} playlist song`,
    `${mood.keywords[0]} song`
  ];
}

function buildMatchReason(place, weather, track, mood) {
  const weatherDesc = String(weather?.description || 'current conditions').toLowerCase();
  const temp = weather?.temperature != null ? `${Math.round(weather.temperature)}°${formatUnit(weather.temperatureUnit, 'temperature')}` : null;
  const placeName = place?.name || 'this destination';

  let weatherPhrase = 'the weather';
  if (/rain|drizzle|storm|thunder|shower/.test(weatherDesc)) {
    weatherPhrase = `the rainy mood around ${placeName}`;
  } else if (/snow|ice/.test(weatherDesc)) {
    weatherPhrase = `the crisp, snowy air in ${placeName}`;
  } else if (/clear|sun/.test(weatherDesc) && temp) {
    weatherPhrase = `the sunny ${temp} day in ${placeName}`;
  } else if (/clear|sun/.test(weatherDesc)) {
    weatherPhrase = `the clear skies over ${placeName}`;
  } else if (/cloud/.test(weatherDesc)) {
    weatherPhrase = `the cloudy, soft light in ${placeName}`;
  } else {
    weatherPhrase = `the current conditions in ${placeName}`;
  }

  const trackLabel = `${track.trackName} by ${track.artistName}`;
  return `Picked ${trackLabel} because its ${mood.label} energy fits ${weatherPhrase} and enhances the travel mood for ${placeName}.`;
}

async function searchTrack(query, excludeTracks = new Set()) {
  const url = new URL(MUSIC_SEARCH_URL);
  url.searchParams.set('term', query);
  url.searchParams.set('media', 'music');
  url.searchParams.set('entity', 'song');
  url.searchParams.set('limit', '12');

  const response = await fetch(url.toString());
  if (!response.ok) {
    throw new Error(`Music search failed with status ${response.status}.`);
  }

  const data = await response.json();
  const tracks = Array.isArray(data?.results) ? data.results : [];
  
  // Find the first track that has a preview URL and hasn't been used before
  const track = tracks.find((item) => {
    const trackId = `${item.trackName}|${item.artistName}`;
    return item.previewUrl && item.trackName && item.artistName && !excludeTracks.has(trackId);
  });

  if (!track) return null;

  return {
    trackName: track.trackName,
    artistName: track.artistName,
    previewUrl: track.previewUrl,
    artworkUrl: (track.artworkUrl100 || '').replace('100x100bb', '512x512bb')
  };
}

function extractAddressPieces(components) {
  const findLongName = (type) => components.find((item) => item.types?.includes(type))?.long_name;

  return {
    city: findLongName('locality') || findLongName('postal_town') || findLongName('administrative_area_level_2'),
    region: findLongName('administrative_area_level_1'),
    country: findLongName('country')
  };
}

function renderSnapshot(place, weather, soundtrack) {
  headingEl.textContent = place.name;
  locationLineEl.textContent = place.fullLabel;
  weatherBadgeEl.textContent = weather.emoji;

  temperatureEl.textContent = formatTemp(weather.temperature, weather.temperatureUnit);
  conditionEl.textContent = weather.description;
  latitudeEl.textContent = formatCoordinate(place.latitude);
  longitudeEl.textContent = formatCoordinate(place.longitude);
  regionEl.textContent = place.region;
  humidityEl.textContent = weather.humidity != null ? `${weather.humidity}${weather.humidityUnit}` : 'N/A';
  windEl.textContent = weather.wind != null ? `${weather.wind} ${formatUnit(weather.windUnit, 'speed')}` : 'N/A';
  feelsLikeEl.textContent = formatTemp(weather.feelsLike, weather.feelsLikeUnit);

  renderSoundtrack(soundtrack);
}

function renderSoundtrack(soundtrack) {
  trackTitleEl.textContent = soundtrack.trackName;
  trackArtistEl.textContent = soundtrack.artistName;
  trackVibeEl.textContent = '';
  moodPillEl.textContent = soundtrack.mood;
  matchReasonEl.textContent = soundtrack.matchReason;

  trackPreviewEl.pause();
  trackPreviewEl.src = soundtrack.previewUrl || '';
  trackPreviewEl.style.display = soundtrack.previewUrl ? 'block' : 'none';

  if (soundtrack.artworkUrl) {
    albumArtEl.src = soundtrack.artworkUrl;
    albumArtEl.style.display = 'block';
    albumFallbackEl.style.display = 'none';
  } else {
    albumArtEl.removeAttribute('src');
    albumArtEl.style.display = 'none';
    albumFallbackEl.style.display = 'grid';
  }
}

function formatTemp(value, unit = 'F') {
  if (value == null) return 'N/A';
  const shortUnit = formatUnit(unit, 'temperature');
  return `${Math.round(Number(value))}°${shortUnit}`;
}

function formatUnit(unit, type) {
  if (!unit) return '';
  const normalized = String(unit).trim().toLowerCase();

  if (type === 'temperature') {
    if (normalized === 'fahrenheit' || normalized === 'f') return 'F';
    if (normalized === 'celsius' || normalized === 'c') return 'C';
  }

  if (type === 'speed') {
    if (normalized === 'miles_per_hour' || normalized === 'mph' || normalized === 'miles per hour') return 'mph';
    if (normalized === 'kilometres_per_hour' || normalized === 'kph' || normalized === 'kilometers per hour') return 'kph';
    if (normalized === 'meters_per_second' || normalized === 'm/s' || normalized === 'meters per second') return 'm/s';
  }

  return unit;
}

function formatCoordinate(value) {
  return Number(value).toFixed(4);
}

function getWeatherDescription(code) {
  // WMO Weather interpretation codes
  // Based on Open-Meteo API weather codes
  if (code === 0) return 'Clear sky';
  if (code === 1 || code === 2) return 'Mostly clear';
  if (code === 3) return 'Overcast';
  if (code === 45 || code === 48) return 'Foggy';
  if (code === 51 || code === 53 || code === 55) return 'Drizzle';
  if (code === 61 || code === 63 || code === 65) return 'Rain';
  if (code === 71 || code === 73 || code === 75) return 'Snow';
  if (code === 77) return 'Snow grains';
  if (code === 80 || code === 81 || code === 82) return 'Rain showers';
  if (code === 85 || code === 86) return 'Snow showers';
  if (code === 95 || code === 96 || code === 99) return 'Thunderstorm';
  return 'Current conditions';
}

function pickWeatherEmoji(description = '') {
  const text = description.toLowerCase();
  if (text.includes('thunder')) return '⛈';
  if (text.includes('snow') || text.includes('ice')) return '❄';
  if (text.includes('rain') || text.includes('drizzle') || text.includes('shower')) return '☔';
  if (text.includes('fog') || text.includes('mist')) return '〰';
  if (text.includes('cloud')) return '☁';
  if (text.includes('sun') || text.includes('clear')) return '☀';
  return '✦';
}

function setStatus(message, type = '') {
  if (!statusEl) return;
  statusEl.textContent = message;
  statusEl.className = 'status';
  if (type) statusEl.classList.add(type);
}

function setLoading(isLoading) {
  searchBtn.disabled = isLoading;
  randomBtn.disabled = isLoading;
  cityInput.disabled = isLoading;
  cityInput.setAttribute('aria-busy', String(isLoading));
}