import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { Truck, PlusCircle, Edit2, Trash2, Save, X } from 'lucide-react';

const FleetSection = ({ onBack }) => {
    const [cars, setCars] = useState([]);
    const [selectedCar, setSelectedCar] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [refresh, setRefresh] = useState(0);
    const [formData, setFormData] = useState({ name: '', number_plate: '', max_weight: '' });

    useEffect(() => {
        api.get('/cars/').then(r => setCars(r.data));
    }, [refresh]);

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            if (isEditing && selectedCar) await api.put(`/cars/${selectedCar.id}`, formData);
            else await api.post('/cars/', formData);
            setRefresh(p => p + 1);
            resetForm();
        } catch (err) { alert("Помилка"); }
    };

    const resetForm = () => {
        setSelectedCar(null);
        setIsEditing(false);
        setFormData({ name: '', number_plate: '', max_weight: '' });
    };

    return (
        <div className="h-full flex flex-col animate-in slide-in-from-bottom-4 duration-300">
            <button onClick={onBack} className="self-start text-gray-500 hover:text-black font-bold mb-4">← Назад</button>
            <div className="flex flex-col md:flex-row gap-8 h-full">
                <div className="w-full md:w-1/3 flex flex-col gap-3 overflow-y-auto pr-2">
                    <div onClick={resetForm} className={`p-6 rounded-3xl cursor-pointer border-2 transition shadow-sm flex items-center justify-center gap-2 font-black ${!selectedCar && !isEditing ? 'bg-[#56FF2B] border-black' : 'bg-gray-100 border-transparent'}`}>
                        <PlusCircle /> ДОДАТИ ТРАНСПОРТ
                    </div>
                    {cars.map(c => (
                        <div key={c.id} onClick={() => { setSelectedCar(c); setIsEditing(false); }} 
                             className={`p-5 rounded-3xl cursor-pointer border-2 transition ${selectedCar?.id === c.id ? 'bg-[#56FF2B] border-black shadow-md' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}>
                            <div className="font-black text-xl tracking-tighter uppercase">{c.name}</div>
                            <div className="text-sm font-mono opacity-60 tracking-widest">{c.number_plate}</div>
                        </div>
                    ))}
                </div>

                <div className="w-full md:w-2/3 bg-gray-100 rounded-[40px] p-8 flex items-center justify-center border border-gray-200 shadow-inner relative">
                    {selectedCar && !isEditing ? (
                        <div className="text-center w-full max-w-md">
                            <div className="absolute top-8 right-8 flex gap-2">
                                <button onClick={() => { setFormData(selectedCar); setIsEditing(true); }} className="p-3 bg-white rounded-full shadow-sm hover:bg-[#56FF2B] transition"><Edit2 size={20}/></button>
                                <button onClick={async () => { if(window.confirm("Видалити?")) { await api.delete(`/cars/${selectedCar.id}`); setRefresh(p+1); resetForm(); } }} className="p-3 bg-white rounded-full shadow-sm hover:bg-red-500 hover:text-white transition"><Trash2 size={20}/></button>
                            </div>
                            <div className="mx-auto mb-8 bg-white rounded-[40px] w-56 h-36 flex items-center justify-center shadow-lg border-4 border-black/5"><Truck size={90}/></div>
                            <h2 className="text-4xl font-black uppercase mb-2">{selectedCar.name}</h2>
                            <p className="text-2xl font-mono tracking-[0.2em] text-gray-400 mb-8">{selectedCar.number_plate}</p>
                            <div className="bg-white rounded-3xl p-6 shadow-sm border border-gray-200">
                                <p className="text-lg font-black uppercase tracking-tight">Вантажомісткість: <span className="text-[#56FF2B]">{selectedCar.max_weight}</span></p>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSave} className="w-full max-w-lg bg-white p-10 rounded-[40px] shadow-2xl border border-gray-200">
                            <h2 className="text-2xl font-black uppercase mb-8 text-center">{isEditing ? 'Редагувати авто' : 'Новий автомобіль'}</h2>
                            <div className="space-y-5">
                                <input className="w-full p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-bold" placeholder="Марка та модель" required value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} />
                                <input className="w-full p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-mono font-bold uppercase tracking-widest" placeholder="Номер (AA0000AA)" required value={formData.number_plate} onChange={e => setFormData({...formData, number_plate: e.target.value})} />
                                <input className="w-full p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-bold" type="number" placeholder="Вантажомісткість (кг)" required value={formData.max_weight} onChange={e => setFormData({...formData, max_weight: e.target.value})} />
                                <button className="w-full bg-[#56FF2B] py-5 rounded-2xl font-black text-xl shadow-lg hover:brightness-95 transition-all flex items-center justify-center gap-2 uppercase tracking-tighter mt-4"><Save size={24}/> Зберегти транспорт</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default FleetSection;