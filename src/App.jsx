import { useMemo, useState } from 'react'
import './App.css'

const QUICK_CITIES = ['Sofia', 'London', 'New York', 'Tokyo', 'Sydney']

const WEATHER_CODE_MAP = [
  { codes: [0], label: 'Clear sky', day: '01d', night: '01n' },
  { codes: [1], label: 'Mainly clear', day: '02d', night: '02n' },
  { codes: [2], label: 'Partly cloudy', day: '03d', night: '03n' },
  { codes: [3], label: 'Overcast', day: '04d', night: '04n' },
  { codes: [45, 48], label: 'Fog', day: '50d', night: '50n' },
  { codes: [51, 53, 55, 56, 57], label: 'Drizzle', day: '09d', night: '09n' },
  { codes: [61, 63, 65, 66, 67], label: 'Rain', day: '10d', night: '10n' },
  { codes: [71, 73, 75, 77], label: 'Snow', day: '13d', night: '13n' },
  { codes: [80, 81, 82], label: 'Rain showers', day: '09d', night: '09n' },
  { codes: [85, 86], label: 'Snow showers', day: '13d', night: '13n' },
  { codes: [95, 96, 99], label: 'Thunderstorm', day: '11d', night: '11n' },
]

function getIconUrl(iconCode) {
  return `https://openweathermap.org/img/wn/${iconCode}@2x.png`
}

function getWeatherMeta(code, isDay = true) {
  const item = WEATHER_CODE_MAP.find((entry) => entry.codes.includes(code))

  if (!item) {
    return {
      label: 'Unknown',
      icon: getIconUrl(isDay ? '50d' : '50n'),
    }
  }

  const iconCode = isDay ? item.day : item.night

  return {
    label: item.label,
    icon: getIconUrl(iconCode),
  }
}

function formatDay(dateValue) {
  return new Date(dateValue).toLocaleDateString(undefined, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
  })
}

function App() {
  const [city, setCity] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [weather, setWeather] = useState(null)

  const forecast = useMemo(() => {
    if (!weather?.daily) {
      return []
    }

    return weather.daily.time.slice(0, 5).map((day, index) => ({
      day,
      max: weather.daily.temperature_2m_max[index],
      min: weather.daily.temperature_2m_min[index],
      code: weather.daily.weather_code[index],
    }))
  }, [weather])

  async function fetchWeatherForCity(cityName) {
    const normalizedCity = cityName.trim()

    if (!normalizedCity) {
      setError('Please enter a city name.')
      setWeather(null)
      return
    }

    setLoading(true)
    setError('')

    try {
      const geocodingResponse = await fetch(
        `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(normalizedCity)}&count=1&language=en&format=json`,
      )

      if (!geocodingResponse.ok) {
        throw new Error('Could not fetch location data.')
      }

      const geocodingData = await geocodingResponse.json()
      const place = geocodingData.results?.[0]

      if (!place) {
        throw new Error('City not found. Please try another name.')
      }

      const forecastResponse = await fetch(
        `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto`,
      )

      if (!forecastResponse.ok) {
        throw new Error('Could not fetch weather forecast.')
      }

      const forecastData = await forecastResponse.json()

      if (!forecastData.current || !forecastData.daily) {
        throw new Error('Incomplete weather data received.')
      }

      setWeather({
        location: {
          name: place.name,
          region: place.admin1,
          country: place.country,
        },
        current: forecastData.current,
        daily: forecastData.daily,
      })
    } catch (requestError) {
      setWeather(null)
      setError(requestError.message || 'Something went wrong. Please try again.')
    } finally {
      setLoading(false)
    }
  }

  async function handleSearch(event) {
    event.preventDefault()
    await fetchWeatherForCity(city)
  }

  async function handleQuickSearch(selectedCity) {
    setCity(selectedCity)
    await fetchWeatherForCity(selectedCity)
  }

  const currentMeta = weather ? getWeatherMeta(weather.current.weather_code, Boolean(weather.current.is_day)) : null

  return (
    <div className="weather-page">
      <main className="weather-shell">
        <header className="hero">
          <p className="eyebrow">Open-Meteo Forecast</p>
          <h1>Weather Snapshot</h1>
          <p className="subtitle">Enter a city, press Search, and see current conditions plus a 5-day outlook.</p>

          <form className="search-form" onSubmit={handleSearch}>
            <label htmlFor="city" className="sr-only">
              City
            </label>
            <input
              id="city"
              name="city"
              type="text"
              placeholder="e.g. Sofia"
              value={city}
              onChange={(event) => setCity(event.target.value)}
            />
            <div className="search-actions">
              <button type="submit" disabled={loading}>
                {loading ? 'Searching...' : 'Search'}
              </button>
              <button
                type="button"
                className="secondary-btn"
                onClick={() => {
                  setCity('')
                  setError('')
                  setWeather(null)
                }}
                disabled={loading && !city}
              >
                Clear
              </button>
            </div>
          </form>

          <div className="quick-cities" aria-label="Suggested cities">
            {QUICK_CITIES.map((quickCity) => (
              <button
                key={quickCity}
                type="button"
                className="chip"
                onClick={() => handleQuickSearch(quickCity)}
                disabled={loading}
              >
                {quickCity}
              </button>
            ))}
          </div>
        </header>

        {!weather && !loading && !error ? (
          <section className="empty-state" aria-live="polite">
            <p className="empty-title">Search for a city to begin</p>
            <p className="empty-subtitle">Tip: use one of the quick city buttons above for faster demo results.</p>
          </section>
        ) : null}

        {error ? <p className="status error">{error}</p> : null}

        {!error && loading ? <p className="status">Loading weather data...</p> : null}

        {!loading && weather ? (
          <section className="results" aria-live="polite">
            <article className="card current-card">
              <div>
                <p className="location">
                  {weather.location.name}
                  {weather.location.region ? `, ${weather.location.region}` : ''}
                  {weather.location.country ? `, ${weather.location.country}` : ''}
                </p>
                <div className="current-main">
                  <img className="weather-icon" src={currentMeta.icon} alt={currentMeta.label} loading="lazy" />
                  <p className="current-temp">{Math.round(weather.current.temperature_2m)}°C</p>
                </div>
                <p className="condition">{currentMeta.label}</p>
              </div>

              <dl className="details">
                <div>
                  <dt>Feels like</dt>
                  <dd>{Math.round(weather.current.apparent_temperature)}°C</dd>
                </div>
                <div>
                  <dt>Wind</dt>
                  <dd>{Math.round(weather.current.wind_speed_10m)} km/h</dd>
                </div>
              </dl>
            </article>

            <section className="forecast-section" aria-label="Next days forecast">
              <div className="section-head">
                <h2>Next 5 Days</h2>
                <p>Daily max and min temperature</p>
              </div>

              <div className="forecast-grid">
                {forecast.map((dayForecast) => {
                  const dayMeta = getWeatherMeta(dayForecast.code, true)

                  return (
                    <article key={dayForecast.day} className="card forecast-card">
                      <p className="day">{formatDay(dayForecast.day)}</p>
                      <img className="weather-icon" src={dayMeta.icon} alt={dayMeta.label} loading="lazy" />
                      <p className="condition">{dayMeta.label}</p>
                      <p className="range">
                        {Math.round(dayForecast.max)}° / {Math.round(dayForecast.min)}°
                      </p>
                    </article>
                  )
                })}
              </div>
            </section>
          </section>
        ) : null}
      </main>
    </div>
  )
}

export default App
