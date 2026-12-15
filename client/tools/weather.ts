/**
 * @license
 * Copyright (C) 2024-2026 Burak Günaydin
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, version 3 of the License.
 *
 * This program is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with this program. If not, see <https://www.gnu.org/licenses/>.
 */

// The weather comes from Open-Meteo, which needs no key. The browser asks it directly: nothing about the wardrobe is sent.

import { scopedName } from '@teatype/sync';

interface iPlace {
    latitude: number;
    longitude: number;
    name: string;
}

interface iWeather {
    /** What it feels like now (°C) */
    feels: number;
    /** Highest and lowest of the day (°C) */
    max: number;
    min: number;
    /** Chance of rain today, percent */
    rain: number;
    summary: string;
    temperature: number;
    /** km/h */
    wind: number;
    fetchedAt: number;
}

const CACHE_KEY = 'knitpick-weather';
const MAX_AGE = 30 * 60 * 1000;

// WMO weather codes, https://open-meteo.com/en/docs
const SUMMARY: [number, string][] = [
    [0, 'Clear'],
    [3, 'Cloudy'],
    [48, 'Fog'],
    [57, 'Drizzle'],
    [67, 'Rain'],
    [77, 'Snow'],
    [82, 'Showers'],
    [86, 'Snow showers'],
    [99, 'Thunderstorm'],
];

const describe = (code: number): string => SUMMARY.find(([limit]) => code <= limit)?.[1] ?? 'Unknown';

const getJson = async (url: string): Promise<Record<string, any>> => { // eslint-disable-line @typescript-eslint/no-explicit-any
    const response = await fetch(url);
    if (!response.ok) {
        throw new Error(`The weather service answered ${response.status}`);
    }
    return response.json();
};

/** Places with this name, the first is the most likely */
const searchPlaces = async (name: string): Promise<iPlace[]> => {
    if (!name.trim()) {
        return [];
    }
    const result = await getJson(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name.trim())}&count=5&language=en`);
    return ((result.results ?? []) as Record<string, unknown>[]).map((place) => ({
        latitude: place.latitude as number,
        longitude: place.longitude as number,
        name: [place.name, place.admin1, place.country].filter(Boolean).join(', '),
    }));
};

/** The place of this device, if the browser is allowed to tell */
const locate = (): Promise<iPlace> =>
    new Promise((resolve, reject) => {
        if (!navigator.geolocation) {
            reject(new Error('This browser cannot tell where it is'));
            return;
        }
        navigator.geolocation.getCurrentPosition(
            (position) => resolve({ latitude: position.coords.latitude, longitude: position.coords.longitude, name: 'Here' }),
            () => reject(new Error('The location is not allowed')),
            { maximumAge: 10 * 60 * 1000, timeout: 10_000 },
        );
    });

const read = (place: iPlace): iWeather | null => {
    try {
        const cached = JSON.parse(localStorage.getItem(scopedName(CACHE_KEY)) ?? 'null');
        return cached && cached.latitude === place.latitude && cached.longitude === place.longitude && Date.now() - cached.weather.fetchedAt < MAX_AGE ? cached.weather : null;
    } catch {
        return null;
    }
};

/** The weather of a place now and for the day, the last answer is kept for half an hour */
const fetchWeather = async (place: iPlace, force = false): Promise<iWeather> => {
    const cached = force ? null : read(place);
    if (cached) {
        return cached;
    }
    const query = new URLSearchParams({
        latitude: String(place.latitude),
        longitude: String(place.longitude),
        current: 'temperature_2m,apparent_temperature,weather_code,wind_speed_10m',
        daily: 'temperature_2m_max,temperature_2m_min,precipitation_probability_max',
        timezone: 'auto',
        forecast_days: '1',
    });
    const result = await getJson(`https://api.open-meteo.com/v1/forecast?${query}`);
    const weather: iWeather = {
        feels: result.current.apparent_temperature,
        fetchedAt: Date.now(),
        max: result.daily.temperature_2m_max[0],
        min: result.daily.temperature_2m_min[0],
        rain: result.daily.precipitation_probability_max?.[0] ?? 0,
        summary: describe(result.current.weather_code),
        temperature: result.current.temperature_2m,
        wind: result.current.wind_speed_10m,
    };
    localStorage.setItem(scopedName(CACHE_KEY), JSON.stringify({ latitude: place.latitude, longitude: place.longitude, weather }));
    return weather;
};

const toFahrenheit = (celsius: number): number => (celsius * 9) / 5 + 32;

/** "14°" or "57°F" */
const degrees = (celsius: number, fahrenheit: boolean): string => (fahrenheit ? `${Math.round(toFahrenheit(celsius))}°F` : `${Math.round(celsius)}°`);

/** A line for the log of a day */
const weatherLine = (weather: iWeather, fahrenheit: boolean): string =>
    `${degrees(weather.temperature, fahrenheit)} ${weather.summary.toLowerCase()}, ${degrees(weather.min, fahrenheit)} to ${degrees(weather.max, fahrenheit)}${weather.rain >= 40 ? `, ${weather.rain}% rain` : ''}`;

export type { iPlace, iWeather };
export { degrees, fetchWeather, locate, searchPlaces, weatherLine };
