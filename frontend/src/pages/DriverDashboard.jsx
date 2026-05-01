import React, { useState, useEffect, useMemo } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Clock, CheckCircle, LogOut, Package, Truck, Play, MapPin } from 'lucide-react';
import { useJsApiLoader, GoogleMap, DirectionsRenderer } from '@react-google-maps/api';

const mapContainerStyle = { width: '100%', height: '100%' };

const DriverDashboard = () => {
    const { user, logout } = useAuth();
    
    // NEW STATE: We track the entire route object now, not just loose orders
    const [activeRoute, setActiveRoute] = useState(null);
    const [loading, setLoading] = useState(true);
    
    // MAP & LOCATION STATES
    const [currentLocation, setCurrentLocation] = useState(null);
    const [directionsResponse, setDirectionsResponse] = useState(null);

    // Initialize Google Maps
    const { isLoaded } = useJsApiLoader({
        id: 'google-map-script',
        googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY
    });

    // 1. FETCH THE ROUTE
    const fetchActiveRoute = async () => {
        try {
            const response = await api.get('/orders/my-active');
            setActiveRoute(response.data);
        } catch (error) {
            if (error.response?.status === 404) {
                setActiveRoute(null); // Driver is free, no active route
            } else {
                console.error("Помилка завантаження маршруту", error);
            }
        } finally {
            setLoading(false);
        }
    };

    // 2. TRACK DRIVER GPS LOCATION
    useEffect(() => {
        fetchActiveRoute();

        const watchId = navigator.geolocation.watchPosition(
            (position) => {
                setCurrentLocation({
                    lat: position.coords.latitude,
                    lng: position.coords.longitude
                });
            },
            (error) => console.error("Error watching location:", error),
            { enableHighAccuracy: true, maximumAge: 10000 }
        );

        return () => navigator.geolocation.clearWatch(watchId);
    }, []);

    // 3. PROCESS THE SEQUENCE
    // We use useMemo so this only recalculates when activeRoute changes
    const remainingOrders = useMemo(() => {
        if (!activeRoute || !activeRoute.order_sequence) return [];
        
        // Map the IDs in the sequence back to the actual order objects
        return activeRoute.order_sequence
            .map(id => activeRoute.orders.find(o => o.id === id))
            .filter(o => o && o.status === 'in_progress'); // Only keep undelivered ones
    }, [activeRoute]);

    const currentOrder = remainingOrders.length > 0 ? remainingOrders[0] : null;

    // 4. CALCULATE GOOGLE MAPS ROUTE (MULTI-STOP)
    useEffect(() => {
        if (!isLoaded || !currentLocation || remainingOrders.length === 0) {
            setDirectionsResponse(null);
            return;
        }

        const origin = currentLocation;
        const destination = remainingOrders[remainingOrders.length - 1]; // The final stop
        
        // Everything in between origin and destination is a waypoint
        const waypoints = remainingOrders.slice(0, -1).map(order => ({
            location: { lat: order.latitude, lng: order.longitude },
            stopover: true
        }));

        const directionsService = new window.google.maps.DirectionsService();
        directionsService.route(
            {
                origin: origin,
                destination: { lat: destination.latitude, lng: destination.longitude },
                waypoints: waypoints,
                travelMode: window.google.maps.TravelMode.DRIVING,
            },
            (result, status) => {
                if (status === window.google.maps.DirectionsStatus.OK) {
                    setDirectionsResponse(result);
                } else {
                    console.error(`Google Maps error: ${status}`);
                }
            }
        );
    }, [currentLocation, remainingOrders, isLoaded]);

    // 5. ACTION HANDLER
    const handleOrderDelivered = async (orderId) => {
        try {
            await api.put(`/orders/${orderId}/status`, { status: 'delivered' });
            
            // Optimistically update the UI to instantly redraw the map
            setActiveRoute(prevRoute => {
                if (!prevRoute) return prevRoute;
                const updatedOrders = prevRoute.orders.map(o => 
                    o.id === orderId ? { ...o, status: 'delivered' } : o
                );
                return { ...prevRoute, orders: updatedOrders };
            });
            
            // Note: If this was the last order, remainingOrders becomes empty,
            // the map clears, and the driver sees the "Base" state. 
            // You can add logic here to trigger a status update to 'free' for the driver.
            
        } catch (error) {
            console.error("Failed to update status", error);
            alert("Помилка оновлення статусу.");
        }
    };

    return (
        <div className="h-screen bg-white font-sans flex flex-col overflow-hidden">
            {/* HEADER */}
            <header className="border-b-4 border-black p-4 flex justify-between items-center bg-white z-10">
                <div className="flex items-center gap-3">
                    <Truck className="w-8 h-8" />
                    <div>
                        <h1 className="font-black text-2xl uppercase tracking-tighter leading-none">Driver Console</h1>
                        <p className="font-bold text-gray-500 text-sm uppercase tracking-widest">{user?.full_name}</p>
                    </div>
                </div>
                <button onClick={logout} className="flex items-center gap-2 font-bold uppercase tracking-widest hover:bg-black hover:text-white border-2 border-transparent hover:border-black px-4 py-2 transition-all">
                    <LogOut size={18} /> Вийти
                </button>
            </header>

            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                
                {/* LEFT SIDEBAR: ORDER LIST */}
                <div className="w-full md:w-1/3 bg-white border-r-4 border-black flex flex-col overflow-hidden">
                    <div className="p-6 border-b-4 border-black bg-gray-100">
                        <h2 className="text-3xl font-black uppercase tracking-tighter">Поточний Маршрут</h2>
                        <p className="font-bold text-gray-500 tracking-widest uppercase mt-1">
                            {remainingOrders.length} замовлень залишилось
                        </p>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 space-y-4">
                        {loading ? (
                            <div className="animate-pulse flex flex-col gap-4">
                                {[1, 2, 3].map(i => <div key={i} className="h-24 bg-gray-200 border-2 border-gray-300"></div>)}
                            </div>
                        ) : remainingOrders.length > 0 ? (
                            remainingOrders.map((order, index) => (
                                <div key={order.id} className={`border-4 p-4 transition-all relative overflow-hidden group ${
                                    index === 0 ? 'border-black bg-black text-white shadow-[4px_4px_0px_0px_rgba(0,0,0,0.2)]' : 'border-gray-200 bg-white hover:border-black'
                                }`}>
                                    <div className="flex justify-between items-start mb-4">
                                        <div className="flex items-center gap-2">
                                            <div className={`w-8 h-8 flex items-center justify-center font-black text-lg ${index === 0 ? 'bg-white text-black' : 'bg-black text-white'}`}>
                                                {index + 1}
                                            </div>
                                            <h3 className="font-black text-lg truncate max-w-[200px]">{order.address}</h3>
                                        </div>
                                    </div>
                                    
                                    <div className={`flex items-center gap-2 font-bold text-sm tracking-widest uppercase mb-4 ${index === 0 ? 'text-gray-300' : 'text-gray-500'}`}>
                                        <Clock size={16} />
                                        {order.start_time} - {order.end_time}
                                    </div>

                                    {index === 0 && (
                                        <button 
                                            onClick={() => handleOrderDelivered(order.id)}
                                            className="w-full bg-white text-black border-2 border-transparent hover:border-black font-black uppercase tracking-widest py-3 flex items-center justify-center gap-2 transition-all"
                                        >
                                            <CheckCircle size={20} />
                                            Доставлено
                                        </button>
                                    )}
                                </div>
                            ))
                        ) : (
                            <div className="h-full flex flex-col items-center justify-center text-center p-6 border-4 border-dashed border-gray-300 text-gray-400">
                                <CheckCircle size={64} className="mb-4" />
                                <p className="font-black text-xl uppercase tracking-widest">Немає активних замовлень</p>
                                <p className="font-bold text-sm mt-2">Очікуйте на нові призначення бази.</p>
                            </div>
                        )}
                    </div>
                </div>

                {/* RIGHT SIDE: GOOGLE MAPS RENDERING */}
                <div className="w-full md:w-2/3 bg-gray-200 relative overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-auto">
                        
                        {!isLoaded ? (
                            <div className="animate-pulse text-gray-500 font-bold uppercase tracking-widest flex items-center gap-2">
                                <MapPin className="animate-bounce" /> Завантаження карти...
                            </div>
                        ) : remainingOrders.length > 0 ? (
                            <div className="w-full h-full relative">
                                <GoogleMap
                                    mapContainerStyle={mapContainerStyle}
                                    center={currentLocation || { lat: 50.4501, lng: 30.5234 }} 
                                    zoom={14}
                                    options={{
                                        disableDefaultUI: true, 
                                        zoomControl: true,
                                    }}
                                >
                                    {directionsResponse && (
                                        <DirectionsRenderer 
                                            options={{ 
                                                directions: directionsResponse,
                                                suppressMarkers: false 
                                            }} 
                                        />
                                    )}
                                </GoogleMap>

                                {/* Floating Action Banner */}
                                <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-black text-white px-6 py-3 shadow-[4px_4px_0px_0px_rgba(0,0,0,0.5)] font-black text-sm uppercase tracking-wider border-2 border-black z-10 flex items-center gap-2 whitespace-nowrap">
                                    <MapPin size={16} /> Наступна зупинка: {currentOrder.address}
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center opacity-50 pointer-events-none">
                                <div className="absolute inset-0 opacity-10" style={{backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '20px 20px'}}></div>
                                <Package size={120} className="text-gray-500 relative z-10" />
                                <h3 className="text-2xl font-black text-gray-500 mt-4 uppercase tracking-widest relative z-10">
                                    База
                                </h3>
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default DriverDashboard;