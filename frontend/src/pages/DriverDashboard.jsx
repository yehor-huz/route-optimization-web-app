import React, { useState, useEffect } from 'react';
import api from '../api/axios';
import { useAuth } from '../context/AuthContext';
import { Clock, CheckCircle, LogOut, Package, Truck, Play } from 'lucide-react';

const DriverDashboard = () => {
    const { user, logout } = useAuth();
    const [orders, setOrders] = useState([]);
    const [loading, setLoading] = useState(true);

    const fetchOrders = async () => {
        try {
            const response = await api.get('/orders/my');
            const activeOrders = response.data.filter(o => o.status !== 'delivered' && o.status !== 'canceled');
            setOrders(activeOrders);
        } catch (error) {
            console.error("Помилка завантаження", error);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchOrders();
    }, []);

    const updateOrderStatus = async (orderId, newStatus) => {
        try {
            await api.patch(`/orders/${orderId}/status`, { status: newStatus });
            fetchOrders(); 
        } catch (error) {
            console.error("Помилка оновлення статусу", error);
            alert("Помилка оновлення статусу");
        }
    };

    const handleStartRoute = async () => {
        const newOrders = orders.filter((o) => o.status === "new");
        if (newOrders.length === 0) return;

        try {
            for (const order of newOrders) {
                await api.patch(`/orders/${order.id}/status`, { status: "in_progress" });
            }
            fetchOrders();
        } catch (error) {
            console.error("Помилка початку маршруту", error);
            alert("Сталася помилка при запуску маршруту");
        }
    };

    const currentOrder = orders.length > 0 ? orders[0] : null;
    const hasNewOrders = orders.some((o) => o.status === "new");

    return (
        <div className="h-screen bg-white font-sans flex flex-col overflow-hidden">
            <header className="bg-black text-[#56FF2B] p-4 flex justify-between items-center shadow-lg z-20 shrink-0">
                <div className="flex items-center gap-2">
                    <Truck size={24}/>
                    <h1 className="text-xl font-black tracking-widest uppercase">ROS.DRIVER</h1>
                </div>
                <div className="flex items-center gap-4">
                    <span className="font-bold text-white text-sm hidden sm:block">{user?.name || "Водій"}</span>
                    <button onClick={logout} className="bg-white/10 p-2 rounded-full hover:bg-white/20 transition">
                        <LogOut size={18}/>
                    </button>
                </div>
            </header>

            <div className="flex-1 flex flex-col md:flex-row overflow-hidden">
                
                <div className="w-full md:w-1/3 bg-gray-50 flex flex-col p-6 overflow-y-auto border-r border-gray-200 shadow-xl z-10">
                    {loading ? (
                        <div className="m-auto font-bold text-gray-400 animate-pulse">Завантаження...</div>
                    ) : currentOrder ? (
                        <div className="flex flex-col h-full animate-in slide-in-from-left-4 duration-500">
                            <div className="flex justify-between items-center mb-6">
                                <span className="font-black text-xs text-gray-400 uppercase tracking-widest">Поточне замовлення</span>
                                <span className="bg-black text-white text-xs font-bold px-3 py-1 rounded-full">Черга: {orders.length}</span>
                            </div>

                            <div className="flex-1 flex flex-col gap-6">
                                <div>
                                    <h2 className="text-4xl font-black text-gray-800 leading-tight uppercase mb-2">
                                        {currentOrder.address}
                                    </h2>
                                    <div className="inline-flex items-center gap-2 bg-[#56FF2B]/20 text-green-800 px-4 py-2 rounded-xl font-bold">
                                        <Clock size={18}/>
                                        {currentOrder.start_time} - {currentOrder.end_time}
                                    </div>
                                    <div className="mt-2">
                                        <span className={`px-2 py-1 text-xs font-bold uppercase rounded ${
                                            currentOrder.status === 'new' ? 'bg-yellow-200 text-yellow-800' : 
                                            'bg-blue-200 text-blue-800'
                                        }`}>
                                            {currentOrder.status}
                                        </span>
                                    </div>
                                </div>

                                {currentOrder.description && (
                                    <div className="bg-white p-6 rounded-3xl border-2 border-gray-100 shadow-sm">
                                        <p className="text-xs font-black text-gray-300 uppercase mb-2">Опис</p>
                                        <p className="font-medium text-gray-600">"{currentOrder.description}"</p>
                                    </div>
                                )}

                                <div className="mt-auto flex flex-col gap-3">
                                    {currentOrder.status === 'in_progress' && (
                                        <button 
                                            onClick={() => {
                                                if (window.confirm("Підтвердити доставку?")) {
                                                    updateOrderStatus(currentOrder.id, "delivered");
                                                }
                                            }}
                                            className="w-full bg-black text-[#56FF2B] py-6 rounded-[2rem] font-black text-xl shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 uppercase tracking-wider"
                                        >
                                            <CheckCircle size={28}/> 
                                            Виконано
                                        </button>
                                    )}

                                    {(currentOrder.status === 'new' || currentOrder.status === 'in_progress') && (
                                        <button 
                                            onClick={() => {
                                                if(window.confirm("Ви впевнені, що хочете скасувати це замовлення?")) {
                                                    updateOrderStatus(currentOrder.id, "canceled");
                                                }
                                            }}
                                            className="w-full bg-white text-red-500 border-2 border-red-500 py-4 rounded-[2rem] font-bold text-lg shadow-sm hover:bg-red-50 active:scale-95 transition-all flex items-center justify-center uppercase tracking-wider"
                                        >
                                            Скасувати
                                        </button>
                                    )}
                                </div>
                            </div>
                            
                            {hasNewOrders && (
                                <div className="mt-6 pt-6 border-t-2 border-gray-200">
                                    <button 
                                        onClick={handleStartRoute}
                                        className="w-full bg-blue-600 text-white py-4 rounded-[2rem] font-black text-xl shadow-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 uppercase tracking-wider"
                                    >
                                        <Play size={24}/>
                                        Почати замовлення
                                    </button>
                                </div>
                            )}
                        </div>
                    ) : (
                        <div className="flex flex-col items-center justify-center h-full text-center animate-in zoom-in duration-500">
                            <div className="w-24 h-24 bg-gray-200 rounded-full flex items-center justify-center mb-6">
                                <CheckCircle size={40} className="text-gray-400" />
                            </div>
                            <h2 className="text-2xl font-black text-gray-800 mb-2 uppercase">Всі доставки виконані</h2>
                            <button onClick={fetchOrders} className="mt-4 text-[#56FF2B] font-bold border-b-2 border-transparent hover:border-[#56FF2B] transition">
                                Оновити дані
                            </button>
                        </div>
                    )}
                </div>

                <div className="w-full md:w-2/3 bg-gray-200 relative overflow-hidden">
                    <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                        {currentOrder ? (
                            <div className="w-full h-full relative">
                                <img 
                                    src="/img/map.png" 
                                    alt="Map Route" 
                                    className="w-full h-full object-cover"
                                />
                                <div className="absolute bottom-8 left-1/2 transform -translate-x-1/2 bg-white px-6 py-3 rounded-full shadow-xl font-black text-sm uppercase tracking-wider border-2 border-black">
                                    Маршрут до: {currentOrder.address}
                                </div>
                            </div>
                        ) : (
                            <div className="flex flex-col items-center opacity-50">
                                <div className="absolute inset-0 opacity-10" style={{backgroundImage: 'radial-gradient(#000 1px, transparent 1px)', backgroundSize: '20px 20px'}}></div>
                                
                                <Package size={120} className="text-gray-500 relative z-10" />
                                <h3 className="text-2xl font-black text-gray-500 mt-4 uppercase tracking-widest relative z-10">Base</h3>
                            </div>
                        )}
                    </div>
                </div>

            </div>
        </div>
    );
};

export default DriverDashboard;