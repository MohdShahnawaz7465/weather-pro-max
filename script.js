const apiKey = "e1bfb209f35f4f1f8a1f6b29cdecc86f";

/* =========================
   GLOBAL VARIABLES
========================= */

let currentUnit = "metric";
let forecastData = null;
let currentCity = "Delhi";
let chartInstance = null;
let map = null;
let marker = null;

/* =========================
   SHORTCUT FUNCTIONS
========================= */

function $(id) {
    return document.getElementById(id);
}

function setText(id, value) {
    const el = $(id);
    if (el) {
        el.innerText = value;
    }
}

/* =========================
   WEATHER ICON
========================= */

function getIcon(icon) {
    return `https://openweathermap.org/img/wn/${icon}@4x.png`;
}

/* =========================
   LOADER
========================= */

function showLoader() {
    $("loader")?.classList.remove("hidden");
}

function hideLoader() {
    $("loader")?.classList.add("hidden");
}

/* =========================
   TOAST
========================= */

function showToast(message) {
    const toast = $("toast");
    if (!toast) return;
    toast.innerText = message;
    toast.classList.remove("hidden");
    clearTimeout(toast.timer);
    toast.timer = setTimeout(() => {
        toast.classList.add("hidden");
    }, 2500);
}

/* =========================
   CLOCK
========================= */

function updateClock() {
    const now = new Date();
    setText("liveClock", now.toLocaleTimeString());
    setText("todayDate", now.toDateString());

    // FIX: greeting message based on time
    const hour = now.getHours();
    let greeting = "Good Morning ☀️";
    if (hour >= 12 && hour < 17) greeting = "Good Afternoon 🌤️";
    else if (hour >= 17 && hour < 21) greeting = "Good Evening 🌇";
    else if (hour >= 21 || hour < 5) greeting = "Good Night 🌙";
    setText("greetingText", greeting);
}

/* =========================
   API FETCH
========================= */

async function fetchData(url) {
    const response = await fetch(url);
    const data = await response.json();
    if (!response.ok) {
        throw new Error(data.message || "Error fetching data");
    }
    return data;
}

/* =========================
   GET WEATHER
========================= */

async function getWeather(city) {
    try {
        showLoader();

        const input = $("city");
        const cityName = city || (input ? input.value.trim() : "") || "Delhi";
        currentCity = cityName;

        if (input) {
            input.value = cityName;
        }

        const weatherURL = `https://api.openweathermap.org/data/2.5/weather?q=${cityName}&appid=${apiKey}&units=${currentUnit}`;
        const forecastURL = `https://api.openweathermap.org/data/2.5/forecast?q=${cityName}&appid=${apiKey}&units=${currentUnit}`;

        const weather = await fetchData(weatherURL);
        forecastData = await fetchData(forecastURL);

        updateMainUI(weather);
        updateForecast();
        updateDetails(weather);
        updateChart();
        loadMap(weather.coord.lat, weather.coord.lon, weather.name);
        loadFavorites();
        showToast(`Weather loaded for ${weather.name}`);

    } catch (error) {
        showToast(error.message || "City not found");
    } finally {
        hideLoader();
    }
}

/* =========================
   UPDATE MAIN UI
========================= */

function updateMainUI(data) {
    const unit = currentUnit === "metric" ? "°C" : "°F";

    setText("cityName", data.name);
    setText("countryName", data.sys.country);
    setText("temperature", `${Math.round(data.main.temp)}${unit}`);
    setText("weatherDescription", data.weather[0].description);
    setText("weatherType", data.weather[0].main);
    setText("miniTemp", `${Math.round(data.main.temp)}°`);
    setText("minTemp", `${Math.round(data.main.temp_min)}${unit}`);
    setText("maxTemp", `${Math.round(data.main.temp_max)}${unit}`);

    const iconEl = $("weatherIcon");
    if (iconEl) {
        iconEl.src = getIcon(data.weather[0].icon);
    }
}

/* =========================
   DETAILS
========================= */

function updateDetails(data) {
    const unit = currentUnit === "metric" ? "°C" : "°F";

    setText("feelsLike", `${Math.round(data.main.feels_like)}${unit}`);
    setText("humidity", `${data.main.humidity}%`);
    setText("wind", `${data.wind.speed} m/s`);
    setText("pressure", `${data.main.pressure} hPa`);
    setText("visibilityCard", `${(data.visibility / 1000).toFixed(1)} km`);
    setText("sunrise", new Date(data.sys.sunrise * 1000).toLocaleTimeString());
    setText("sunset", new Date(data.sys.sunset * 1000).toLocaleTimeString());
    setText("humidityQuick", `${data.main.humidity}%`);
    setText("windQuick", `${data.wind.speed} m/s`);
    setText("feelsLikeQuick", `${Math.round(data.main.feels_like)}${unit}`);
    setText("visibilityQuick", `${(data.visibility / 1000).toFixed(1)} km`);
}

/* =========================
   FORECAST
========================= */

function updateForecast() {
    if (!forecastData) return;

    const container = $("forecast");
    const daily = $("forecastContainer");

    if (!container || !daily) return;

    container.innerHTML = "";
    daily.innerHTML = "";

    /* HOURLY */
    forecastData.list.slice(0, 8).forEach(item => {
        const time = new Date(item.dt * 1000).toLocaleTimeString([], {
            hour: "2-digit",
            minute: "2-digit"
        });
        container.innerHTML += `
        <div class="forecast-card">
            <h4>${time}</h4>
            <img src="${getIcon(item.weather[0].icon)}" alt="${item.weather[0].main}">
            <h3>${Math.round(item.main.temp)}°</h3>
            <p>${item.weather[0].main}</p>
        </div>`;
    });

    /* DAILY */
    const days = {};
    forecastData.list.forEach(item => {
        const date = item.dt_txt.split(" ")[0];
        if (!days[date]) {
            days[date] = item;
        }
    });

    Object.values(days).slice(0, 7).forEach(item => {
        const day = new Date(item.dt_txt).toLocaleDateString([], {
            weekday: "short"
        });
        daily.innerHTML += `
        <div class="forecast-card">
            <h4>${day}</h4>
            <img src="${getIcon(item.weather[0].icon)}" alt="${item.weather[0].main}">
            <h3>${Math.round(item.main.temp)}°</h3>
            <p>${item.weather[0].main}</p>
        </div>`;
    });
}

/* =========================
   CHART
========================= */

function updateChart() {
    if (!forecastData) return;

    const ctx = $("tempChart");
    if (!ctx) return;

    const labels = forecastData.list.slice(0, 8).map(item =>
        item.dt_txt.split(" ")[1].slice(0, 5)
    );

    const temps = forecastData.list.slice(0, 8).map(item =>
        Math.round(item.main.temp)
    );

    if (chartInstance) {
        chartInstance.destroy();
    }

    chartInstance = new Chart(ctx, {
        type: "line",
        data: {
            labels: labels,
            datasets: [{
                label: "Temperature",
                data: temps,
                borderWidth: 3,
                tension: 0.4,
                fill: true,
                borderColor: "rgba(79, 172, 254, 1)",
                backgroundColor: "rgba(79, 172, 254, 0.15)",
                pointBackgroundColor: "rgba(79, 172, 254, 1)",
                pointRadius: 5
            }]
        },
        options: {
            responsive: true,
            plugins: {
                legend: {
                    labels: { color: "white" }
                }
            },
            scales: {
                x: { ticks: { color: "white" } },
                y: { ticks: { color: "white" } }
            }
        }
    });
}

/* =========================
   MAP
========================= */

function loadMap(lat, lon, city) {
    setTimeout(() => {
        if (!map) {
            map = L.map("weatherMap").setView([lat, lon], 10);
            L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
                attribution: "© OpenStreetMap"
            }).addTo(map);
        } else {
            map.setView([lat, lon], 10);
        }

        if (marker) {
            marker.remove();
        }

        marker = L.marker([lat, lon])
            .addTo(map)
            .bindPopup(city)
            .openPopup();

        map.invalidateSize();
    }, 300);
}

/* =========================
   LOCATION WEATHER
========================= */

function getLocationWeather() {
    if (!navigator.geolocation) {
        showToast("Geolocation not supported");
        return;
    }
    navigator.geolocation.getCurrentPosition(
        async (position) => {
            const lat = position.coords.latitude;
            const lon = position.coords.longitude;
            const url = `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&appid=${apiKey}&units=${currentUnit}`;
            try {
                const data = await fetchData(url);
                getWeather(data.name);
            } catch (e) {
                showToast("Could not get location weather");
            }
        },
        () => {
            showToast("Location access denied");
        }
    );
}

/* =========================
   DARK MODE
========================= */

function toggleDark() {
    document.body.classList.toggle("dark");
}

/* =========================
   UNIT TOGGLE
========================= */

function toggleUnit() {
    currentUnit = currentUnit === "metric" ? "imperial" : "metric";
    setText("unitBtn", currentUnit === "metric" ? "°C" : "°F");
    getWeather(currentCity);
}

/* =========================
   SCROLL SECTION
========================= */

function scrollToSection(id) {
    const section = document.getElementById(id);
    if (section) {
        section.scrollIntoView({ behavior: "smooth" });
    }
}

/* =========================
   VOICE SEARCH
========================= */

function startVoiceSearch() {
    if (!("webkitSpeechRecognition" in window)) {
        showToast("Voice search not supported");
        return;
    }
    const recognition = new webkitSpeechRecognition();
    recognition.lang = "en-US";
    recognition.start();
    recognition.onresult = (event) => {
        const city = event.results[0][0].transcript;
        const input = $("city");
        if (input) input.value = city;
        getWeather(city);
    };
    recognition.onerror = () => {
        showToast("Voice search failed");
    };
}

/* =========================
   LANGUAGE
========================= */

function changeLanguage(lang) {
    showToast(`Language changed to ${lang}`);
}

/* =========================
   FAVORITES
========================= */

function saveFavoriteCity() {
    let favorites = JSON.parse(localStorage.getItem("favorites")) || [];
    if (!favorites.includes(currentCity)) {
        favorites.push(currentCity);
        localStorage.setItem("favorites", JSON.stringify(favorites));
        showToast("City saved to favorites");
    } else {
        showToast("City already in favorites");
    }
    loadFavorites();
}

function loadFavorites() {
    const container = $("favoriteCities");
    if (!container) return;
    container.innerHTML = "";
    const favorites = JSON.parse(localStorage.getItem("favorites")) || [];
    favorites.forEach(city => {
        const btn = document.createElement("button");
        btn.className = "favorite-city-btn";
        btn.innerText = city;
        btn.onclick = () => getWeather(city);
        container.appendChild(btn);
    });
}

/* =========================
   CHART BUTTON
========================= */

function showTempChart() {
    updateChart();
}

/* =========================
   START — FIX: everything
   runs inside DOMContentLoaded
   so DOM is ready before any
   element is accessed
========================= */

document.addEventListener("DOMContentLoaded", () => {

    // start clock
    updateClock();
    setInterval(updateClock, 1000);

    // load favorites from storage
    loadFavorites();

    // FIX: city keypress listener moved
    // inside here so DOM is ready
    const cityInput = $("city");
    if (cityInput) {
        cityInput.addEventListener("keypress", function(e) {
            if (e.key === "Enter") {
                getWeather();
            }
        });
    }

    // load default weather
    getWeather("Delhi");
});