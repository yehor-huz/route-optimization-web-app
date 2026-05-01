import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { MapPin, Clock, Trash2, Plus, Play } from 'lucide-react';

const DeliverySection = ({ onBack }) => {
    const [drivers, setDrivers] = useState([]);
    const [selectedDrivers, setSelectedDrivers] = useState([]);
    const [points, setPoints] = useState([{ address: '', start_time: '10:00', end_time: '12:00', description: '' }]);

    useEffect(() => {
        api.get('/workers/?status=free').then(r => {
            setDrivers(r.data.filter(w => w.position === 'driver'));
        }).catch(err => {
            console.error("Error fetching available drivers", err);
        });
    }, []);

    const toggleDriver = (id) => {
        setSelectedDrivers(prev => prev.includes(id) ? prev.filter(d => d !== id) : [...prev, id]);
    };

    const handleCreate = async () => {
        if (selectedDrivers.length === 0) return alert("Оберіть хоча б одного водія");
        if (points.some(p => !p.address)) return alert("Вкажіть адреси для всіх точок");

        try {
            // Крок 1: Створюємо замовлення в базі даних (вони отримують статус 'new')
            await api.post('/orders/batch', {
                order_data: points,
                driver_ids: selectedDrivers
            });

            // Крок 2: Одразу запускаємо алгоритм для розрахунку маршрутів
            const dispatchResponse = await api.post('/orders/dispatch');
            
            // Виводимо повідомлення від бекенду (наприклад: "Successfully calculated routes. 3 orders assigned...")
            alert(dispatchResponse.data.message || "Доставку успішно розраховано та розподілено");
            
            onBack();
        } catch (err) {
            console.error("Creation or Dispatch error:", err);
            // Якщо помилка сталася на етапі створення АБО на етапі алгоритму, ми її побачимо
            alert(err.response?.data?.detail || "Помилка при створенні або розрахунку доставки");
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
                    <p className="font-black text-gray-400 uppercase text-xs mb-2">Доступні водії</p>
                    {drivers.map(d => (
                        <div key={d.id} onClick={() => toggleDriver(d.id)}
                            className={`p-4 rounded-3xl cursor-pointer border-2 transition-all ${selectedDrivers.includes(d.id) ? 'bg-[#56FF2B] border-black shadow-md translate-x-2' : 'bg-gray-100 border-transparent hover:bg-gray-200'}`}>
                            <div className="font-bold text-lg">{d.full_name || d.username}</div>
                            <div className="text-sm opacity-60">Графік: {d.start_time}-{d.end_time}</div>
                        </div>
                    ))}
                    {drivers.length === 0 && (
                        <div className="text-sm text-red-500 p-4 bg-red-50 rounded-3xl border border-red-100">
                            Немає вільних водіїв
                        </div>
                    )}
                </div>

                <div className="w-full md:w-2/3 bg-gray-100 rounded-[40px] p-6 flex flex-col relative overflow-hidden shadow-inner border border-gray-200">
                    <div className="flex-1 overflow-y-auto space-y-4 mb-24 pr-2">
                        {points.map((p, idx) => (
                            <div key={idx} className="bg-white p-5 rounded-[30px] shadow-sm border border-gray-200 flex flex-col gap-4 relative">
                                {points.length > 1 && (
                                    <button onClick={() => setPoints(points.filter((_, i) => i !== idx))} className="absolute top-4 right-4 text-red-400 hover:text-red-600">
                                        <Trash2 size={20}/>
                                    </button>
                                )}
                                
                                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border">
                                    <MapPin size={20} className="text-[#56FF2B]"/>
                                    <input className="bg-transparent w-full font-bold outline-none" placeholder="Введіть адресу доставки..." value={p.address} onChange={e => {
                                        const n = [...points]; n[idx].address = e.target.value; setPoints(n);
                                    }}/>
                                </div>
                                <div className="flex gap-4">
                                    <div className="flex items-center gap-2 bg-gray-50 p-2 px-4 rounded-2xl border flex-1">
                                        <Clock size={16}/>
                                        <input type="time" className="bg-transparent w-full text-sm outline-none" value={p.start_time} onChange={e => {
                                            const n = [...points]; n[idx].start_time = e.target.value; setPoints(n);
                                        }}/>
                                    </div>
                                    <div className="flex items-center gap-2 bg-gray-50 p-2 px-4 rounded-2xl border flex-1">
                                        <input type="time" className="bg-transparent w-full text-sm outline-none" value={p.end_time} onChange={e => {
                                            const n = [...points]; n[idx].end_time = e.target.value; setPoints(n);
                                        }}/>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3 bg-gray-50 p-3 rounded-2xl border">
                                    <input className="bg-transparent w-full text-sm outline-none" placeholder="Коментар (опціонально)..." value={p.description || ''} onChange={e => {
                                        const n = [...points]; n[idx].description = e.target.value; setPoints(n);
                                    }}/>
                                </div>
                            </div>
                        ))}
                        <button onClick={() => setPoints([...points, {address: '', start_time: '10:00', end_time: '12:00', description: ''}])}
                            className="w-full border-4 border-dashed border-gray-300 rounded-[30px] p-6 text-gray-400 font-black hover:bg-white hover:text-[#56FF2B] transition-all flex items-center justify-center gap-2 uppercase">
                            <Plus size={24}/> Додати точку
                        </button>
                    </div>

                    <button onClick={handleCreate} disabled={selectedDrivers.length === 0 || points.length === 0} className="absolute bottom-6 left-6 right-6 bg-black text-[#56FF2B] py-5 rounded-full font-black text-xl shadow-2xl hover:scale-[1.02] disabled:opacity-50 disabled:hover:scale-100 transition-all flex items-center justify-center gap-3 uppercase tracking-tighter">
                        <Play fill="#56FF2B" size={24}/> Розрахувати маршрути
                    </button>
                </div>
            </div>
        </div>
    );
};

export default DeliverySection;