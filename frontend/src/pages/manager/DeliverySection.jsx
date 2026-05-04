import React, { useState, useEffect, useCallback } from 'react';
import api from '../../api/axios';
import { MapPin, Clock, Trash2, Plus, Play, PackageX } from 'lucide-react';

const DeliverySection = ({ onBack }) => {
    const [drivers, setDrivers] = useState([]);
    const [selectedDrivers, setSelectedDrivers] = useState([]);
    const [points, setPoints] = useState([{ address: '', start_time: '10:00', end_time: '12:00', description: '' }]);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [scheduledRoutes, setScheduledRoutes] = useState([]);
    const [unassignedOrders, setUnassignedOrders] = useState([]);

    const fetchData = useCallback(async () => {
        try {
            const [driversRes, queueRes, unassignedRes] = await Promise.all([
                api.get('/workers/?status=free'),
                api.get('/routes/queue'),
                api.get('/orders/unassigned')
            ]);
            setDrivers(driversRes.data.filter(w => w.position === 'driver'));
            setScheduledRoutes(queueRes.data);
            setUnassignedOrders(unassignedRes.data);
        } catch (error) {
            console.error("Data fetch error", error);
        }
    }, []);

    useEffect(() => {
        fetchData();
    }, [fetchData]);

    const toggleDriver = (id) => {
        setSelectedDrivers(prev => prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]);
    };

    const handleCreate = async () => {
        if (isSubmitting) return;
        if (selectedDrivers.length === 0) return alert("Оберіть хоча б одного водія");
        
        const validPoints = points.filter(p => p.address.trim() !== '');
        
        // Allow submission if there are valid new points OR existing unassigned orders
        if (validPoints.length === 0 && unassignedOrders.length === 0) {
            return alert("Вкажіть адреси для всіх нових точок або додайте їх до існуючих нерозподілених замовлень.");
        }

        setIsSubmitting(true);

        try {
            const response = await api.post('/orders/process-delivery', {
                order_data: validPoints,
                driver_ids: selectedDrivers
            });

            alert(response.data.message || "Доставку успішно розраховано та розподілено");
            setPoints([{ address: '', start_time: '10:00', end_time: '12:00', description: '' }]);
            fetchData();
        } catch (err) {
            console.error("Transaction error:", err);
            alert(err.response?.data?.detail || "Помилка при обробці доставки.");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleDeleteRoute = async (routeId) => {
        if (!window.confirm("Видалити цей запланований маршрут? Точки повернуться в статус нових.")) return;
        try {
            await api.delete(`/routes/${routeId}`);
            fetchData();
        } catch (err) {
            alert("Помилка видалення маршруту");
        }
    };

    const handleDeleteOrder = async (orderId) => {
        if (!window.confirm("Видалити це нерозподілене замовлення?")) return;
        try {
            await api.delete(`/orders/${orderId}`);
            fetchData();
        } catch (err) {
            alert("Помилка видалення замовлення");
        }
    };

    return (
        <div className="h-full flex flex-col">
            <div className="flex justify-between items-center mb-6">
                <button onClick={onBack} className="text-gray-500 hover:text-black font-bold text-lg">← Назад</button>
                <h2 className="text-2xl font-black uppercase tracking-widest">Нова доставка</h2>
            </div>
            
            <div className="flex flex-col md:flex-row gap-6 h-full overflow-hidden">
                <div className="w-full md:w-1/3 flex flex-col gap-3 overflow-y-auto pr-2">
                    
                    {unassignedOrders.length > 0 && (
                        <>
                            <p className="font-black text-red-500 uppercase text-xs mb-2 flex items-center gap-2">
                                <PackageX size={16} /> Нерозподілені замовлення ({unassignedOrders.length})
                            </p>
                            {unassignedOrders.map(order => (
                                <div key={order.id} className="p-4 rounded-3xl bg-red-50 border-2 border-red-200 flex justify-between items-center">
                                    <div className="flex-1 pr-4">
                                        <div className="font-bold text-sm truncate">{order.address}</div>
                                        <div className="text-xs text-gray-500 font-bold mt-1">
                                            {order.start_time} - {order.end_time}
                                        </div>
                                    </div>
                                    <button onClick={() => handleDeleteOrder(order.id)} className="text-red-500 hover:bg-red-100 p-2 rounded-full transition-colors flex-shrink-0">
                                        <Trash2 size={20} />
                                    </button>
                                </div>
                            ))}
                            <hr className="my-2 border-gray-200" />
                        </>
                    )}

                    <p className="font-black text-gray-400 uppercase text-xs mb-2 mt-2">Доступні водії</p>
                    {drivers.map(d => (
                        <div key={d.id} onClick={() => toggleDriver(d.id)}
                            className={`p-4 rounded-3xl cursor-pointer border-2 transition-all ${selectedDrivers.includes(d.id) ? 'bg-black text-white shadow-md translate-x-2 border-black' : 'bg-gray-100 border-transparent hover:bg-gray-200'}`}>
                            <div className="font-bold text-lg">{d.full_name || d.username}</div>
                            <div className="text-sm opacity-60 font-bold tracking-wider">Графік: {d.start_time}-{d.end_time}</div>
                        </div>
                    ))}
                    {drivers.length === 0 && (
                        <div className="text-sm text-red-500 p-4 bg-red-50 rounded-3xl border border-red-100 font-bold">
                            Немає вільних водіїв
                        </div>
                    )}
                    
                    {scheduledRoutes.length > 0 && (
                        <>
                            <p className="font-black text-gray-400 uppercase text-xs mt-6 mb-2">Черга маршрутів</p>
                            {scheduledRoutes.map(route => (
                                <div key={route.id} className="p-4 rounded-3xl bg-gray-50 border-2 border-gray-200 flex justify-between items-center">
                                    <div>
                                        <div className="font-bold text-sm">Водій ID: {route.driver_id}</div>
                                        <div className="text-sm text-gray-500 font-bold">Точок: {route.order_sequence.length}</div>
                                        <div className="text-xs font-black text-blue-600 uppercase mt-1">{route.status}</div>
                                    </div>
                                    <button onClick={() => handleDeleteRoute(route.id)} className="text-red-500 hover:bg-red-50 p-2 rounded-full transition-colors">
                                        <Trash2 size={20} />
                                    </button>
                                </div>
                            ))}
                        </>
                    )}
                </div>

                <div className="w-full md:w-2/3 bg-gray-100 rounded-[40px] p-6 flex flex-col relative overflow-hidden shadow-inner border border-gray-200">
                    <div className="flex-1 overflow-y-auto space-y-4 mb-24 pr-2">
                        <p className="font-black text-gray-400 uppercase text-xs">Додати нові точки</p>
                        {points.map((p, idx) => (
                            <div key={idx} className="bg-white p-5 rounded-[30px] shadow-sm border border-gray-200 flex flex-col gap-4 relative">
                                {points.length > 1 && (
                                    <button onClick={() => setPoints(points.filter((_, i) => i !== idx))} className="absolute top-4 right-4 text-red-400 hover:text-red-600">
                                        <Trash2 size={20}/>
                                    </button>
                                )}
                                
                                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border">
                                    <MapPin size={20} className="text-black"/>
                                    <input className="bg-transparent w-full font-bold outline-none" placeholder="Введіть адресу доставки..." value={p.address} onChange={e => {
                                        const n = [...points]; n[idx].address = e.target.value; setPoints(n);
                                    }}/>
                                </div>
                                <div className="flex gap-4">
                                    <div className="flex items-center gap-2 bg-gray-50 p-2 px-4 rounded-2xl border flex-1">
                                        <Clock size={16}/>
                                        <input type="time" className="bg-transparent w-full text-sm font-bold outline-none" value={p.start_time} onChange={e => {
                                            const n = [...points]; n[idx].start_time = e.target.value; setPoints(n);
                                        }}/>
                                    </div>
                                    <div className="flex items-center gap-2 bg-gray-50 p-2 px-4 rounded-2xl border flex-1">
                                        <input type="time" className="bg-transparent w-full text-sm font-bold outline-none" value={p.end_time} onChange={e => {
                                            const n = [...points]; n[idx].end_time = e.target.value; setPoints(n);
                                        }}/>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border">
                                    <input className="bg-transparent w-full text-sm font-bold outline-none" placeholder="Коментар (опціонально)..." value={p.description || ''} onChange={e => {
                                        const n = [...points]; n[idx].description = e.target.value; setPoints(n);
                                    }}/>
                                </div>
                            </div>
                        ))}
                        <button onClick={() => setPoints([...points, {address: '', start_time: '10:00', end_time: '12:00', description: ''}])}
                            className="w-full border-4 border-dashed border-gray-300 rounded-[30px] p-6 text-gray-400 font-black hover:bg-white hover:text-black transition-all flex items-center justify-center gap-2 uppercase">
                            <Plus size={24}/> Додати точку
                        </button>
                    </div>

                    <button 
                        onClick={handleCreate} 
                        disabled={isSubmitting || selectedDrivers.length === 0 || (points.every(p => p.address.trim() === '') && unassignedOrders.length === 0)} 
                        className="absolute bottom-6 left-6 right-6 bg-black text-white py-5 rounded-full font-black text-xl shadow-2xl hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 transition-all flex items-center justify-center gap-3 uppercase tracking-tighter">
                        <Play fill="white" size={24}/> {isSubmitting ? 'Обробка...' : 'Розрахувати маршрути'}
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeliverySection;