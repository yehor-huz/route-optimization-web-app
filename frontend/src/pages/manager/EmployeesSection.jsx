import { useState, useEffect } from "react";
import axios from "../../api/axios";
import { UserPlus, Edit2, Trash2, Shield, User, Clock } from "lucide-react";

export default function EmployeesSection({ onBack }) {
  const [workers, setWorkers] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    username: "",
    full_name: "",
    position: "driver",
    status: "free",
    password: "",
    start_time: "09:00",
    end_time: "18:00",
  });

  useEffect(() => {
    fetchWorkers();
  }, []);

  const fetchWorkers = async () => {
    try {
      const response = await axios.get("/workers/");
      setWorkers(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  const handleEdit = (worker) => {
    setEditingId(worker.id);
    setFormData({
      username: worker.username,
      full_name: worker.full_name || "",
      position: worker.position,
      status: worker.status,
      password: "",
      start_time: worker.start_time || "09:00",
      end_time: worker.end_time || "18:00",
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = { ...formData };
      if (!payload.password) delete payload.password;

      if (editingId) {
        await axios.put(`/workers/${editingId}`, payload);
      } else {
        await axios.post("/workers/", payload);
      }
      
      setEditingId(null);
      setFormData({ 
        username: "", 
        full_name: "", 
        position: "driver", 
        status: "free", 
        password: "",
        start_time: "09:00",
        end_time: "18:00"
      });
      fetchWorkers();
    } catch (error) {
      console.error(error);
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`/workers/${id}`);
      fetchWorkers();
    } catch (error) {
      if (error.response?.status === 409) {
        if (window.confirm(error.response.data.detail)) {
          await axios.delete(`/workers/${id}?force=true`);
          fetchWorkers();
        }
      } else {
        console.error(error);
      }
    }
  };

  return (
    <div className="p-6 h-full flex flex-col bg-gray-50">
      
      <div className="flex justify-between items-center mb-6">
        <button onClick={onBack} className="text-gray-500 hover:text-black font-bold text-lg">← Назад</button>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <User className="w-6 h-6 text-blue-600" />
          Керування працівниками
        </h2>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-700 flex items-center gap-2">
          <UserPlus className="w-5 h-5 text-gray-500" />
          {editingId ? "Редагувати працівника" : "Новий працівник"}
        </h3>
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-7 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Логін</label>
            <input
              type="text"
              value={formData.username}
              onChange={(e) => setFormData({ ...formData, username: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">ПІБ</label>
            <input
              type="text"
              value={formData.full_name}
              onChange={(e) => setFormData({ ...formData, full_name: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              {editingId ? "Новий пароль" : "Пароль"}
            </label>
            <input
              type="password"
              value={formData.password}
              onChange={(e) => setFormData({ ...formData, password: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required={!editingId}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Початок зміни</label>
            <input
              type="time"
              value={formData.start_time}
              onChange={(e) => setFormData({ ...formData, start_time: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Кінець зміни</label>
            <input
              type="time"
              value={formData.end_time}
              onChange={(e) => setFormData({ ...formData, end_time: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Роль</label>
            <select
              value={formData.position}
              onChange={(e) => setFormData({ ...formData, position: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
            >
              <option value="driver">Водій</option>
              <option value="manager">Менеджер</option>
            </select>
          </div>
           <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Статус</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
            >
              <option value="free">Вільний</option>
              <option value="working">Працює</option>
              <option value="unavailable">Недоступний</option>
            </select>
          </div>

          <div className="lg:col-span-7 flex justify-end gap-3 mt-4">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setFormData({ 
                    username: "", 
                    full_name: "", 
                    position: "driver", 
                    status: "free", 
                    password: "",
                    start_time: "09:00",
                    end_time: "18:00"
                  });
                }}
                className="px-4 py-2.5 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors font-medium"
              >
                Скасувати
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium flex items-center gap-2 shadow-sm"
            >
              <UserPlus className="w-4 h-4" />
              {editingId ? "Зберегти" : "Додати"}
            </button>
          </div>
        </form>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex-grow overflow-hidden flex flex-col">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">ID</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Логін</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">ПІБ</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Роль</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Графік</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Статус</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Дії</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {workers.map((worker) => (
                <tr key={worker.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">{worker.id}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium text-gray-900">{worker.username}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">{worker.full_name}</td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                    <span className="flex items-center gap-1">
                      {worker.position === 'manager' ? <Shield className="w-4 h-4 text-purple-600" /> : <User className="w-4 h-4 text-green-600" />}
                      {worker.position === 'manager' ? 'Менеджер' : 'Водій'}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    <span className="flex items-center gap-1">
                      <Clock className="w-4 h-4 text-gray-400" />
                      {worker.start_time?.substring(0, 5) || "—"} - {worker.end_time?.substring(0, 5) || "—"}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                     <span className={`px-2.5 py-1 text-xs font-medium rounded-full border ${
                      worker.status === 'free' ? 'bg-green-50 text-green-700 border-green-200' :
                      worker.status === 'working' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-red-50 text-red-700 border-red-200'
                    }`}>
                      {worker.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => handleEdit(worker)} className="text-blue-600 hover:text-blue-900 mr-4 inline-flex items-center gap-1">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(worker.id)} className="text-red-600 hover:text-red-900 inline-flex items-center gap-1">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}