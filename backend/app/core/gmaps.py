# backend/app/core/gmaps.py
import googlemaps
import os
import numpy as np
from dotenv import load_dotenv
from cachetools import TTLCache
from typing import Tuple, Optional

load_dotenv()

API_KEY = os.getenv("GOOGLE_MAPS_API_KEY")
gmaps_client = googlemaps.Client(key=API_KEY) if API_KEY else None

distance_cache = TTLCache(maxsize=2000, ttl=300)

def get_coordinates(address: str):
    if not gmaps_client or not address:
        return None, None
    try:
        geocode_result = gmaps_client.geocode(address)
        if geocode_result:
            location = geocode_result[0]['geometry']['location']
            return round(location['lat'], 5), round(location['lng'], 5)
    except Exception as e:
        print(f"Geocoding Error for '{address}': {e}")
    return None, None

def _fetch_and_cache_batch(origins, destinations):
    if not gmaps_client or not origins or not destinations:
        return

    try:
        response = gmaps_client.distance_matrix(origins=origins, destinations=destinations, mode="driving")
        
        for i, origin in enumerate(origins):
            for j, dest in enumerate(destinations):
                element = response['rows'][i]['elements'][j]
                
                if element['status'] == 'OK':
                    duration_mins = element['duration']['value'] / 60.0
                else:
                    duration_mins = float('inf')
                
                distance_cache[(origin, dest)] = duration_mins

    except Exception as e:
        print(f"Batch API Error: {e}")

def build_distance_matrix(coords):
    matrix_size = len(coords)
    distance_matrix = np.zeros((matrix_size, matrix_size))

    missing_origins = set()
    missing_destinations = set()

    for i in range(matrix_size):
        for j in range(matrix_size):
            if i == j:
                continue 
            
            origin = coords[i]
            dest = coords[j]
            
            if (origin, dest) not in distance_cache:
                missing_origins.add(origin)
                missing_destinations.add(dest)

    if missing_origins and missing_destinations:
        _fetch_and_cache_batch(list(missing_origins), list(missing_destinations))

    for i in range(matrix_size):
        for j in range(matrix_size):
            if i == j:
                distance_matrix[i][j] = 0.0
            else:
                distance_matrix[i][j] = distance_cache.get((coords[i], coords[j]), 10.0)

    return distance_matrix

def geocode_address(address: str) -> Tuple[Optional[float], Optional[float]]:
    try:
        geocode_result = gmaps_client.geocode(address)
        if geocode_result:
            location = geocode_result[0]['geometry']['location']
            return location['lat'], location['lng']
        return None, None
    except Exception as e:
        print(f"Geocoding error: {e}")
        return None, None