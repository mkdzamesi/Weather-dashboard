const API_KEY = '5b8cef9fe70077f5d862c7f0fb4fae31'; // OpenWeatherMap API key
const API_BASE_URL = 'https://api.openweathermap.org/data/2.5';

let isCelsius = true;
let currentCity = null;
let currentLat = null;
let currentLon = null;

const searchInput = document.getElementById('searchInput');
const searchBtn = document.getElementById('searchBtn');
const currentLocationBtn = document.getElementById('currentLocationBtn');
const weatherInfo = document.getElementById('weatherInfo');
const errorMessage = document.getElementById('errorMessage');
const loading = document.getElementById('loading');
const darkModeToggle = document.getElementById('darkModeToggle');
const celsiusBtn = document.getElementById('celsiusBtn');
const fahrenheitBtn = document.getElementById('fahrenheitBtn');
const favoriteBtn = document.getElementById('favoriteBtn');
const favoritesList = document.getElementById('favoritesList');
const favoritesSection = document.getElementById('favorites');

// Initialize
init();

function init() {
    loadTheme();
    loadFavorites();
    attachEventListeners();
}

function attachEventListeners() {
    searchBtn.addEventListener('click', searchWeather);
    searchInput.addEventListener('keypress', (e) => {
        if (e.key === 'Enter') searchWeather();
    });
    currentLocationBtn.addEventListener('click', getCurrentLocation);
    darkModeToggle.addEventListener('click', toggleDarkMode);
    celsiusBtn.addEventListener('click', () => switchUnit(true));
    fahrenheitBtn.addEventListener('click', () => switchUnit(false));
}

// Dark Mode
function toggleDarkMode() {
    document.body.classList.toggle('dark-mode');
    localStorage.setItem('darkMode', document.body.classList.contains('dark-mode'));
}

function loadTheme() {
    if (localStorage.getItem('darkMode') === 'true') {
        document.body.classList.add('dark-mode');
    }
}

// Temperature Unit Toggle
function switchUnit(celsius) {
    isCelsius = celsius;
    celsiusBtn.classList.toggle('active', celsius);
    fahrenheitBtn.classList.toggle('active', !celsius);
    
    if (currentCity) {
        getWeather(currentCity);
    }
}

function convertTemperature(celsius) {
    return isCelsius ? celsius : (celsius * 9/5) + 32;
}

function getUnitSymbol() {
    return isCelsius ? '°C' : '°F';
}

// Search Weather
async function searchWeather() {
    const city = searchInput.value.trim();
    if (!city) {
        showError('Please enter a city name');
        return;
    }
    await getWeather(city);
}

// Get Current Location
function getCurrentLocation() {
    if (navigator.geolocation) {
        showLoading(true);
        navigator.geolocation.getCurrentPosition(
            (position) => {
                const { latitude, longitude } = position.coords;
                getWeatherByCoordinates(latitude, longitude);
            },
            () => {
                showError('Unable to get your location. Please enable location access.');
                showLoading(false);
            }
        );
    } else {
        showError('Geolocation is not supported by your browser.');
    }
}

// Fetch Weather Data
async function getWeather(city) {
    showLoading(true);
    hideError();

    try {
        const geoResponse = await fetch(
            `${API_BASE_URL}/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${API_KEY}`
        );

        if (!geoResponse.ok) throw new Error('City not found');

        const geoData = await geoResponse.json();
        if (geoData.length === 0) {
            showError('City not found. Please try again.');
            showLoading(false);
            return;
        }

        const { lat, lon, name, country } = geoData[0];
        currentCity = `${name}, ${country}`;
        currentLat = lat;
        currentLon = lon;
        
        await fetchWeatherData(lat, lon, name, country);
    } catch (error) {
        showError(error.message || 'Error fetching weather data');
        showLoading(false);
    }
}

async function getWeatherByCoordinates(lat, lon) {
    showLoading(true);
    hideError();

    try {
        const reverseGeoResponse = await fetch(
            `${API_BASE_URL}/geo/1.0/reverse?lat=${lat}&lon=${lon}&limit=1&appid=${API_KEY}`
        );

        const reverseGeoData = await reverseGeoResponse.json();
        const { name, country } = reverseGeoData[0] || { name: 'Unknown', country: 'Unknown' };
        currentCity = `${name}, ${country}`;
        currentLat = lat;
        currentLon = lon;
        
        await fetchWeatherData(lat, lon, name, country);
    } catch (error) {
        showError('Error fetching location data');
        showLoading(false);
    }
}

async function fetchWeatherData(lat, lon, name, country) {
    try {
        const units = isCelsius ? 'metric' : 'imperial';
        
        const weatherResponse = await fetch(
            `${API_BASE_URL}/weather?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`
        );

        if (!weatherResponse.ok) throw new Error('Failed to fetch weather');

        const weatherData = await weatherResponse.json();

        const forecastResponse = await fetch(
            `${API_BASE_URL}/forecast?lat=${lat}&lon=${lon}&units=${units}&appid=${API_KEY}`
        );

        if (!forecastResponse.ok) throw new Error('Failed to fetch forecast');

        const forecastData = await forecastResponse.json();

        displayWeather(weatherData, name, country);
        displayForecast(forecastData);
        updateFavoriteButton();
        showLoading(false);

    } catch (error) {
        showError(error.message || 'Error fetching weather data');
        showLoading(false);
    }
}

// Display Weather
function displayWeather(data, cityName, country) {
    const { main, weather, wind, clouds, visibility, sys } = data;
    const tempUnit = getUnitSymbol();
    const speedUnit = isCelsius ? 'km/h' : 'mph';
    const speedMultiplier = isCelsius ? 3.6 : 2.237;

    document.getElementById('cityName').textContent = `${cityName}, ${country}`;
    document.getElementById('temperature').textContent = `${Math.round(main.temp)}${tempUnit}`;
    document.getElementById('description').textContent = weather[0].description;
    document.getElementById('feelsLike').textContent = `${Math.round(main.feels_like)}${tempUnit}`;
    document.getElementById('humidity').textContent = `${main.humidity}%`;
    document.getElementById('windSpeed').textContent = `${(wind.speed * speedMultiplier).toFixed(1)} ${speedUnit}`;
    document.getElementById('pressure').textContent = `${main.pressure} hPa`;
    document.getElementById('uvIndex').textContent = 'N/A';
    document.getElementById('visibility').textContent = `${(visibility / 1000).toFixed(1)} km`;

    const iconCode = weather[0].icon;
    document.getElementById('weatherIcon').src = `https://openweathermap.org/img/wn/${iconCode}@4x.png`;

    weatherInfo.classList.remove('hidden');
}

// Display Forecast
function displayForecast(data) {
    const forecastContainer = document.getElementById('forecast');
    forecastContainer.innerHTML = '';

    const dailyForecasts = {};
    const tempUnit = getUnitSymbol();

    data.list.forEach(forecast => {
        const date = new Date(forecast.dt * 1000).toLocaleDateString();
        if (!dailyForecasts[date]) {
            dailyForecasts[date] = forecast;
        }
    });

    Object.values(dailyForecasts).slice(0, 5).forEach(forecast => {
        const date = new Date(forecast.dt * 1000).toLocaleDateString('en-US', {
            weekday: 'short',
            month: 'short',
            day: 'numeric'
        });

        const iconCode = forecast.weather[0].icon;
        const temp = Math.round(forecast.main.temp);
        const tempMin = Math.round(forecast.main.temp_min);
        const tempMax = Math.round(forecast.main.temp_max);

        const forecastItem = document.createElement('div');
        forecastItem.className = 'forecast-item';
        forecastItem.innerHTML = `
            <div class="date">${date}</div>
            <img src="https://openweathermap.org/img/wn/${iconCode}@2x.png" alt="Weather">
            <div class="description">${forecast.weather[0].main}</div>
            <div class="temp-range">${tempMin}${tempUnit} / ${tempMax}${tempUnit}</div>
        `;

        forecastContainer.appendChild(forecastItem);
    });
}

// Favorites
function saveFavorite() {
    if (!currentCity) return;
    
    let favorites = JSON.parse(localStorage.getItem('weatherFavorites') || '[]');
    if (!favorites.includes(currentCity)) {
        favorites.push(currentCity);
        localStorage.setItem('weatherFavorites', JSON.stringify(favorites));
        updateFavoriteButton();
        loadFavorites();
    }
}

function removeFavorite() {
    if (!currentCity) return;
    
    let favorites = JSON.parse(localStorage.getItem('weatherFavorites') || '[]');
    favorites = favorites.filter(fav => fav !== currentCity);
    localStorage.setItem('weatherFavorites', JSON.stringify(favorites));
    updateFavoriteButton();
    loadFavorites();
}

function updateFavoriteButton() {
    const favorites = JSON.parse(localStorage.getItem('weatherFavorites') || '[]');
    const isFavorited = favorites.includes(currentCity);
    favoriteBtn.textContent = isFavorited ? '★' : '☆';
    favoriteBtn.classList.toggle('favorited', isFavorited);
    favoriteBtn.onclick = isFavorited ? removeFavorite : saveFavorite;
}

function loadFavorites() {
    const favorites = JSON.parse(localStorage.getItem('weatherFavorites') || '[]');
    favoritesList.innerHTML = '';
    
    if (favorites.length === 0) {
        favoritesSection.classList.add('hidden');
        return;
    }

    favoritesSection.classList.remove('hidden');
    favorites.forEach(city => {
        const item = document.createElement('div');
        item.className = 'favorite-item';
        item.textContent = city;
        item.onclick = () => getWeather(city);
        favoritesList.appendChild(item);
    });
}

// UI Helpers
function showLoading(show) {
    loading.classList.toggle('hidden', !show);
}

function showError(message) {
    errorMessage.textContent = message;
    errorMessage.classList.remove('hidden');
    weatherInfo.classList.add('hidden');
}

function hideError() {
    errorMessage.classList.add('hidden');
}

console.log('🌤️ Weather Dashboard loaded!');