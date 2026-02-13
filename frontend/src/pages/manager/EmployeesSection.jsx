import React, { useState, useEffect } from 'react';
import api from '../../api/axios';
import { User, Clock, Truck, PlusCircle, Edit2, Trash2, X, Save } from 'lucide-react';

const EmployeesSection = ({ onBack }) => {
    const [workers, setWorkers] = useState([]);
    const [cars, setCars] = useState([]);
    const [selectedWorker, setSelectedWorker] = useState(null);
    const [isEditing, setIsEditing] = useState(false);
    const [refresh, setRefresh] = useState(0);

    const [formData, setFormData] = useState({
        username: '', password: '', full_name: '', position: 'driver', start_time: '09:00', end_time: '18:00', car_id: ''
    });

    useEffect(() => {
        api.get('/workers/').then(r => setWorkers(r.data));
        api.get('/cars/').then(r => setCars(r.data));
    }, [refresh]);

    const handleSave = async (e) => {
        e.preventDefault();
        try {
            const payload = { ...formData, car_id: formData.car_id ? parseInt(formData.car_id) : 0 };
            if (isEditing && selectedWorker) {
                await api.put(`/workers/${selectedWorker.id}`, payload);
            } else {
                await api.post('/workers/', payload);
            }
            setRefresh(p => p + 1);
            resetForm();
        } catch (err) { alert("Помилка збереження"); }
    };
    const handleDelete = async () => {
        // Перше стандартне підтвердження
        if (!window.confirm("Видалити цього працівника?")) return;

        try {
            // Спроба 1: Звичайне видалення
            await api.delete(`/workers/${selectedWorker.id}`);
            
            // Якщо все ок
            setRefresh(p => p + 1);
            resetForm();
            
        } catch (err) {
            // Перевіряємо, чи це наша спеціальна помилка "409 Conflict"
            if (err.response && err.response.status === 409) {
                
                // Показуємо повідомлення з бекенду ("У водія є Х замовлень...")
                const message = err.response.data.detail || "Є активні замовлення.";
                
                // Друге підтвердження (Force Delete)
                if (window.confirm(`${message}\n\nВидалити примусово і скинути замовлення?`)) {
                    try {
                        // Спроба 2: Видалення з прапорцем force=true
                        await api.delete(`/workers/${selectedWorker.id}?force=true`);
                        setRefresh(p => p + 1);
                        resetForm();
                        alert("Працівника видалено, замовлення відв'язано.");
                    } catch (forceErr) {
                        alert("Помилка примусового видалення: " + forceErr.message);
                    }
                }
            } else {
                // Інші помилки (наприклад, 500 або мережа)
                alert("Помилка видалення: " + (err.response?.data?.detail || err.message));
            }
        }
    };

    const resetForm = () => {
        setSelectedWorker(null);
        setIsEditing(false);
        setFormData({ username: '', password: '', full_name: '', position: 'driver', start_time: '09:00', end_time: '18:00', car_id: '' });
    };

    return (
        <div className="h-full flex flex-col animate-in fade-in duration-300">
            <button onClick={onBack} className="self-start text-gray-500 hover:text-black font-bold mb-4">← Назад</button>
            <div className="flex flex-col md:flex-row gap-8 h-full overflow-hidden">
                <div className="w-full md:w-1/3 flex flex-col gap-3 overflow-y-auto pr-2">
                    <div onClick={resetForm} className={`p-6 rounded-3xl cursor-pointer border-2 transition shadow-sm flex items-center justify-center gap-2 font-black ${!selectedWorker && !isEditing ? 'bg-[#56FF2B] border-black' : 'bg-gray-100 border-transparent'}`}>
                        <PlusCircle /> НОВИЙ ПРАЦІВНИК
                    </div>
                    {workers.map(w => (
                        <div key={w.id} onClick={() => { setSelectedWorker(w); setIsEditing(false); }} 
                             className={`p-5 rounded-3xl cursor-pointer border-2 transition ${selectedWorker?.id === w.id ? 'bg-[#56FF2B] border-black shadow-md' : 'bg-gray-50 border-transparent hover:bg-gray-100'}`}>
                            <div className="font-black text-lg uppercase tracking-tighter">{w.full_name}</div>
                            <div className="text-xs font-bold opacity-50 uppercase">{w.position}</div>
                        </div>
                    ))}
                </div>

                <div className="w-full md:w-2/3 bg-gray-100 rounded-[40px] p-8 flex items-center justify-center relative border border-gray-200 shadow-inner">
                    {selectedWorker && !isEditing ? (
                        <div className="text-center w-full max-w-md">
                            <div className="absolute top-8 right-8 flex gap-2">
                                <button onClick={() => { 
                                    setFormData({...selectedWorker, password: '', car_id: selectedWorker.car?.id || ''}); 
                                    setIsEditing(true); 
                                }} className="p-3 bg-white rounded-full shadow-sm hover:bg-[#56FF2B] transition"><Edit2 size={20}/></button>
                                <button onClick={async () => {
                                    if(window.confirm("Видалити?")) { await api.delete(`/workers/${selectedWorker.id}`); setRefresh(p+1); resetForm(); }
                                }} className="p-3 bg-white rounded-full shadow-sm hover:bg-red-500 hover:text-white transition"><Trash2 size={20}/></button>
                            </div>
                            <div className="mx-auto mb-6 bg-white rounded-full w-32 h-32 flex items-center justify-center shadow-lg border-4 border-[#56FF2B]"><User size={64}/></div>
                            <h2 className="text-3xl font-black uppercase mb-1">{selectedWorker.full_name}</h2>
                            <p className="text-[#56FF2B] font-black mb-8">@{selectedWorker.username}</p>
                            <div className="bg-white rounded-[30px] p-6 text-left shadow-sm space-y-4 border border-gray-200">
                                <div className="flex items-center gap-4 font-bold"><Clock className="text-[#56FF2B]"/> {selectedWorker.start_time} — {selectedWorker.end_time}</div>
                                <div className="flex items-center gap-4 font-bold"><Truck className="text-[#56FF2B]"/> {selectedWorker.car ? `${selectedWorker.car.name} [${selectedWorker.car.number_plate}]` : 'Авто не призначено'}</div>
                            </div>
                        </div>
                    ) : (
                        <form onSubmit={handleSave} className="w-full max-w-lg bg-white p-8 rounded-[40px] shadow-xl border border-gray-200">
                            <h2 className="text-2xl font-black uppercase mb-6 text-center">{isEditing ? 'Редагування' : 'Реєстрація'}</h2>
                            <div className="space-y-4">
                                <input className="w-full p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-bold" placeholder="Повне ім'я" required value={formData.full_name} onChange={e => setFormData({...formData, full_name: e.target.value})} />
                                <div className="grid grid-cols-2 gap-4">
                                    <input className="p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-bold" placeholder="Логін" required value={formData.username} onChange={e => setFormData({...formData, username: e.target.value})} />
                                    <input className="p-4 bg-gray-50 rounded-2xl border focus:border-[#56FF2B] outline-none font-bold" type="password" placeholder="Пароль" required={!isEditing} value={formData.password} onChange={e => setFormData({...formData, password: e.target.value})} />
                                </div>
                                <select className="w-full p-4 bg-gray-50 rounded-2xl border font-bold outline-none" value={formData.position} onChange={e => setFormData({...formData, position: e.target.value})}>
                                    <option value="driver">Водій</option>
                                    <option value="manager">Менеджер</option>
                                </select>
                                {formData.position === 'driver' && (
                                    <select className="w-full p-4 bg-white border-2 border-[#56FF2B] rounded-2xl font-bold outline-none" value={formData.car_id} onChange={e => setFormData({...formData, car_id: e.target.value})}>
                                        <option value="">Оберіть транспорт</option>
                                        <option value="0">Без автомобіля</option>
                                        {cars.map(c => <option key={c.id} value={c.id}>{c.name} ({c.number_plate})</option>)}
                                    </select>
                                )}
                                <button className="w-full bg-[#56FF2B] py-5 rounded-2xl font-black text-lg shadow-lg hover:brightness-95 transition-all flex items-center justify-center gap-2 uppercase tracking-tighter"><Save size={22}/> Зберегти дані</button>
                            </div>
                        </form>
                    )}
                </div>
            </div>
        </div>
    );
};

export default EmployeesSection;