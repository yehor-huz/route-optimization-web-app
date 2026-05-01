import os
import math
import logging
from app.algorithm.order import Order
import googlemaps

class Solver:
    def __init__(self, orderList: list[Order]):
        self.orderList = orderList
        # Automatically fetch the real Google matrix upon initialization
        self.distanceMatrix = self.formDistanceMatrix(self.orderList)
        self.population = []

    def formDistanceMatrix(self, orderList: list[Order]):
        n = len(orderList)
        if n == 0:
            return []
            
        locations = [order.getCoordinates() for order in orderList]
        matrix = [[0.0] * n for _ in range(n)]
        
        try:
            api_key = os.getenv("VITE_GOOGLE_MAPS_API_KEY") or os.getenv("GOOGLE_MAPS_API_KEY")
            gmaps = googlemaps.Client(key=api_key)
            
            response = gmaps.distance_matrix(
                origins=locations,
                destinations=locations,
                mode="driving"
            )
            print(response)
            
            for i, row in enumerate(response['rows']):
                for j, element in enumerate(row['elements']):
                    if i == j:
                        matrix[i][j] = 0.0
                        continue
                        
                    if element['status'] == 'OK':
                        matrix[i][j] = float(element['duration']['value'])
                    else:
                        matrix[i][j] = 999999.0
                        
            return matrix

        except Exception as e:
            logging.error(f"Google API Error in Solver: {e}")
            return matrix

    def addToOrderList(self, newOrders: list[Order]):
        self.orderList.extend(newOrders)
        self.distanceMatrix = self.formDistanceMatrix(self.orderList)
        self.population = []

    def deleteFromOrderList(self, indexList: list[int]):
        count = 0
        for index in sorted(indexList, reverse=True):
            if 0 < index < len(self.orderList):
                logging.warning(f"SYSTEM WARNING: Order at index {index} is being deleted. Ensure this order is uncompleted and properly reassigned.")
                
                del self.orderList[index]
                count += 1
                
        self.distanceMatrix = self.formDistanceMatrix(self.orderList)
        self.population = []
        return count