import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { useJsApiLoader, GoogleMap, DirectionsRenderer } from '@react-google-maps/api';
import { Truck, MapPin, Clock, User } from 'lucide-react';

const mapContainerStyle = { width: '100%', height: '100%' };
const defaultCenter = { lat: 50.4501, lng: 30.5234 };

const ROUTE_COLORS = ['#000000', '#2563EB', '#DC2626', '#16A34A', '#D97706', '#7C3AED'];

const MapSection = ({ onBack }) => {
    const [drivers, setDrivers] = useState([]);
    const [routes, setRoutes] = useState([]);
    const [directions, setDirections] = useState({});
    const [selectedDriverId, setSelectedDriverId] = useState(null);
    const [isLoading, setIsLoading] = useState(true);

    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    });

    const fetchData = useCallback(async () => {
        try {
            setIsLoading(true);
            const [workersRes, routesRes] = await Promise.all([
                api.get('/workers/?status=working'),
                api.get('/routes/active-all') 
            ]);

            const workingDrivers = workersRes.data.filter(w => w.position === 'driver');
            setDrivers(workingDrivers);
            setRoutes(routesRes.data);
        } catch (error) {
            console.error("Failed to fetch map data:", error);
        } finally {
            setIsLoading(false);
        }
    }, []);

    useEffect(() => {
        fetchData();
        const interval = setInterval(fetchData, 30000); // Poll every 30 seconds
        return () => clearInterval(interval);
    }, [fetchData]);

    useEffect(() => {
        if (!isLoaded || routes.length === 0) return;

        const directionsService = new window.google.maps.DirectionsService();

        routes.forEach(route => {
            if (!route.orders || route.orders.length === 0) return;

            // Parse sequence if necessary
            let sequence = route.order_sequence;
            if (typeof sequence === 'string') {
                try {
                    sequence = JSON.parse(sequence);
                } catch (e) {
                    sequence = [];
                }
            }

            const sortedOrders = sequence
                .map(id => route.orders.find(o => o.id === id))
                .filter(Boolean);

            if (sortedOrders.length < 2) return; // Need at least origin and destination

            const originOrder = sortedOrders[0];
            const destinationOrder = sortedOrders[sortedOrders.length - 1];
            const waypoints = sortedOrders.slice(1, -1).map(order => ({
                location: order.latitude ? { lat: parseFloat(order.latitude), lng: parseFloat(order.longitude) } : order.address,
                stopover: true
            }));

            const origin = originOrder.latitude ? { lat: parseFloat(originOrder.latitude), lng: parseFloat(originOrder.longitude) } : originOrder.address;
            const destination = destinationOrder.latitude ? { lat: parseFloat(destinationOrder.latitude), lng: parseFloat(destinationOrder.longitude) } : destinationOrder.address;

            directionsService.route(
                {
                    origin: origin,
                    destination: destination,
                    waypoints: waypoints,
                    travelMode: window.google.maps.TravelMode.DRIVING,
                },
                (result, status) => {
                    if (status === window.google.maps.DirectionsStatus.OK) {
                        setDirections(prev => ({ ...prev, [route.driver_id]: result }));
                    } else {
                        console.error(`Directions request failed for driver ${route.driver_id}:`, status);
                    }
                }
            );
        });
    }, [isLoaded, routes]);

    const handleDriverClick = (driverId) => {
        setSelectedDriverId(prev => prev === driverId ? null : driverId);
    };

    const getDriverRoute = (driverId) => {
        return routes.find(r => r.driver_id === driverId);
    };

    return (
        <div className="h-full flex flex-col md:flex-row overflow-hidden bg-white">
            <div className="w-full md:w-1/3 border-r-4 border-black flex flex-col overflow-hidden bg-gray-50">
                <div className="p-6 border-b-4 border-black bg-white">
                    <button onClick={onBack} className="text-gray-500 hover:text-black font-bold text-lg">← Назад</button>
                    <h2 className="text-2xl font-black uppercase tracking-tighter">Активні доставки</h2>
                    <p className="font-bold text-gray-500 text-sm tracking-widest uppercase mt-1">
                        {drivers.length} Водіїв на маршрутах
                    </p>
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                    {isLoading && drivers.length === 0 ? (
                        <div className="animate-pulse space-y-4">
                            {[1, 2, 3].map(i => <div key={i} className="h-20 bg-gray-200 border-2 border-gray-300"></div>)}
                        </div>
                    ) : drivers.length > 0 ? (
                        drivers.map((driver, index) => {
                            const isSelected = selectedDriverId === driver.id;
                            const driverRoute = getDriverRoute(driver.id);
                            const color = ROUTE_COLORS[index % ROUTE_COLORS.length];

                            return (
                                <div key={driver.id} className="flex flex-col border-2 border-black bg-white transition-all">
                                    <button 
                                        onClick={() => handleDriverClick(driver.id)}
                                        className={`p-4 flex items-center justify-between text-left hover:bg-gray-100 transition-colors ${isSelected ? 'bg-black text-white hover:bg-black' : ''}`}
                                    >
                                        <div className="flex items-center gap-3">
                                            <div className={`p-2 rounded-full border-2 ${isSelected ? 'border-white' : 'border-black'}`} style={{ backgroundColor: isSelected ? 'transparent' : color }}>
                                                <User size={20} className={isSelected ? 'text-white' : 'text-white'} />
                                            </div>
                                            <div>
                                                <h3 className="font-black text-lg uppercase tracking-tight">{driver.full_name || driver.username}</h3>
                                                <span className={`text-xs font-bold uppercase tracking-widest ${isSelected ? 'text-gray-300' : 'text-gray-500'}`}>Статус: Працює</span>
                                            </div>
                                        </div>
                                    </button>

                                    {isSelected && driverRoute && (
                                        <div className="p-4 bg-gray-100 border-t-2 border-black space-y-3">
                                            <h4 className="font-black text-sm uppercase tracking-widest text-gray-500 mb-2">Поточний маршрут</h4>
                                            {driverRoute.orders && driverRoute.orders.map((order, idx) => (
                                                <div key={order.id} className="bg-white p-3 border-2 border-gray-200 flex flex-col gap-2 relative">
                                                    <div className="absolute top-0 left-0 w-1 h-full" style={{ backgroundColor: color }}></div>
                                                    <div className="flex items-start gap-2 pl-2">
                                                        <MapPin size={16} className="mt-1 flex-shrink-0" />
                                                        <span className="font-bold text-sm">{order.address}</span>
                                                    </div>
                                                    <div className="flex items-center justify-between pl-2">
                                                        <div className="flex items-center gap-1 text-xs font-bold text-gray-500 uppercase">
                                                            <Clock size={12} />
                                                            {order.start_time} - {order.end_time}
                                                        </div>
                                                        <span className={`text-xs font-black uppercase tracking-widest ${order.status === 'in_progress' ? 'text-blue-600' : order.status === 'delivered' ? 'text-green-600' : 'text-gray-500'}`}>
                                                            {order.status.replace('_', ' ')}
                                                        </span>
                                                    </div>
                                                </div>
                                            ))}
                                            {(!driverRoute.orders || driverRoute.orders.length === 0) && (
                                                <div className="text-sm font-bold text-gray-500 uppercase tracking-widest text-center py-4">
                                                    Route sequence initializing...
                                                </div>
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-gray-400 p-6 text-center border-4 border-dashed border-gray-200">
                            <Truck size={48} className="mb-4" />
                            <p className="font-black uppercase tracking-widest">No active drivers</p>
                        </div>
                    )}
                </div>
            </div>

            <div className="w-full md:w-2/3 relative bg-gray-200">
                {!isLoaded ? (
                    <div className="absolute inset-0 flex items-center justify-center font-bold uppercase tracking-widest text-gray-500">
                        Initializing Map Engine...
                    </div>
                ) : (
                    <GoogleMap
                        mapContainerStyle={mapContainerStyle}
                        center={defaultCenter}
                        zoom={12}
                        options={{
                            disableDefaultUI: false,
                            zoomControl: true,
                            mapTypeControl: false,
                            streetViewControl: false
                        }}
                    >
                        {drivers.map((driver, index) => {
                            const directionResult = directions[driver.id];
                            if (!directionResult) return null;

                            const isSelected = selectedDriverId === driver.id;
                            const isDimmed = selectedDriverId !== null && !isSelected;
                            const color = ROUTE_COLORS[index % ROUTE_COLORS.length];

                            return (
                                <DirectionsRenderer
                                    key={driver.id}
                                    directions={directionResult}
                                    options={{
                                        suppressMarkers: false,
                                        polylineOptions: {
                                            strokeColor: isSelected ? '#000000' : color,
                                            strokeOpacity: isDimmed ? 0.2 : 0.8,
                                            strokeWeight: isSelected ? 6 : 4,
                                            zIndex: isSelected ? 50 : 10
                                        }
                                    }}
                                />
                            );
                        })}
                    </GoogleMap>
                )}
            </div>
        </div>
    );
};

export default MapSection;