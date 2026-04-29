// frontend/src/pages/manager/FleetSection.jsx
import { useState, useEffect } from "react";
import axios from "../../api/axios";
import { Truck, Plus, Edit2, Trash2 } from "lucide-react";

export default function FleetSection({ onBack }) {
  const [cars, setCars] = useState([]);
  const [drivers, setDrivers] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    name: "",
    number_plate: "",
    max_weight: "",
    status: "available",
    driver_id: "",
  });

  useEffect(() => {
    fetchCars();
    fetchDrivers();
  }, []);

  const fetchCars = async () => {
    try {
      const response = await axios.get("/cars/");
      setCars(response.data);
    } catch (error) {
      console.error(error);
    }
  };

  const fetchDrivers = async () => {
    try {
      const response = await axios.get("/workers/");
      setDrivers(response.data.filter((w) => w.position === "driver"));
    } catch (error) {
      console.error(error);
    }
  };

  const handleEdit = (car) => {
    setEditingId(car.id);
    setFormData({
      name: car.name || "",
      number_plate: car.number_plate,
      max_weight: car.max_weight || "",
      status: car.status,
      driver_id: car.driver_id || "",
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    try {
      const payload = {
        ...formData,
        max_weight: parseInt(formData.max_weight),
        driver_id: formData.driver_id ? parseInt(formData.driver_id) : null,
      };

      if (editingId) {
        await axios.put(`/cars/${editingId}`, payload);
      } else {
        await axios.post("/cars/", payload);
      }

      setEditingId(null);
      setFormData({ name: "", number_plate: "", max_weight: "", status: "available", driver_id: "" });
      fetchCars();
    } catch (error) {
      if (error.response?.data?.detail) alert(error.response.data.detail);
    }
  };

  const handleDelete = async (id) => {
    if (window.confirm("Видалити транспортний засіб?")) {
      try {
        await axios.delete(`/cars/${id}`);
        fetchCars();
      } catch (error) {
        console.error(error);
      }
    }
  };

  const getDriverName = (driverId) => {
    if (!driverId) return "—";
    const driver = drivers.find((d) => d.id === driverId);
    return driver ? (driver.full_name || driver.username) : String(driverId);
  };

  return (
    <div className="p-6 h-full flex flex-col bg-gray-50">
      
      <div className="flex justify-between items-center mb-6">
        <button onClick={onBack} className="text-gray-500 hover:text-black font-bold text-lg">← Назад</button>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
          <Truck className="w-6 h-6 text-green-600" />
          Автопарк
        </h2>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <h3 className="text-lg font-semibold mb-4 text-gray-700 flex items-center gap-2">
          <Plus className="w-5 h-5 text-gray-500" />
          {editingId ? "Редагувати авто" : "Нове авто"}
        </h3>
        <form onSubmit={handleSave} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4 items-end">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Марка/Модель</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Держ. номер</label>
            <input
              type="text"
              value={formData.number_plate}
              onChange={(e) => setFormData({ ...formData, number_plate: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50 uppercase"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Вантажопідйомність (кг)</label>
            <input
              type="number"
              value={formData.max_weight}
              onChange={(e) => setFormData({ ...formData, max_weight: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Статус</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
            >
              <option value="available">Доступний</option>
              <option value="working">В роботі</option>
              <option value="unavailable">Недоступний</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Водій</label>
            <select
              value={formData.driver_id}
              onChange={(e) => setFormData({ ...formData, driver_id: e.target.value })}
              className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
            >
              <option value="">Без водія</option>
              {drivers.map((driver) => (
                <option key={driver.id} value={driver.id}>
                  {driver.full_name || driver.username}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-5 flex justify-end gap-3 mt-4">
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId(null);
                  setFormData({ name: "", number_plate: "", max_weight: "", status: "available", driver_id: "" });
                }}
                className="px-4 py-2.5 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors font-medium"
              >
                Скасувати
              </button>
            )}
            <button
              type="submit"
              className="px-4 py-2.5 bg-green-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium flex items-center gap-2 shadow-sm"
            >
              <Plus className="w-4 h-4" />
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
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Автомобіль</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Держ. номер</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Вантажопідйомність</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Водій</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-gray-600 uppercase tracking-wider">Статус</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-gray-600 uppercase tracking-wider">Дії</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {cars.map((car) => (
                <tr key={car.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div className="p-2 bg-blue-50 rounded-lg text-blue-600">
                        <Truck className="w-5 h-5" />
                      </div>
                      <span className="text-sm font-medium text-gray-900">{car.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-gray-800 font-mono bg-gray-100 px-2 py-1 rounded border border-gray-200 tracking-wider">
                      {car.number_plate}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                    {car.max_weight} кг
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-800 font-medium">
                    {getDriverName(car.driver_id)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm">
                     <span className={`px-2.5 py-1 text-xs font-medium rounded-full border ${
                      car.status === 'available' ? 'bg-green-50 text-green-700 border-green-200' :
                      car.status === 'working' ? 'bg-blue-50 text-blue-700 border-blue-200' :
                      'bg-red-50 text-red-700 border-red-200'
                    }`}>
                      {car.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                    <button onClick={() => handleEdit(car)} className="text-blue-600 hover:text-blue-900 mr-4 inline-flex items-center">
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button onClick={() => handleDelete(car.id)} className="text-red-600 hover:text-red-900 inline-flex items-center">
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