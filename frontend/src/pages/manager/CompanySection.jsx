import { useState, useEffect } from "react";
import axios from "../../api/axios";
import { Building, MapPin, Clock, Save, X, Edit2 } from "lucide-react";

export default function CompanySection({ onBack }) {
  const [company, setCompany] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [formData, setFormData] = useState({
    warehouse_address: "",
    work_day_start: "",
    work_day_end: "",
  });
  const [message, setMessage] = useState({ text: "", type: "" });

  useEffect(() => {
    fetchCompany();
  }, []);

  const fetchCompany = async () => {
    try {
      const response = await axios.get("/companies/me");
      setCompany(response.data);
      setFormData({
        warehouse_address: response.data.warehouse_address || "",
        work_day_start: response.data.work_day_start || "08:00",
        work_day_end: response.data.work_day_end || "18:00",
      });
    } catch (error) {
      showMessage("Помилка завантаження даних компанії", "error");
    }
  };

  const showMessage = (text, type) => {
    setMessage({ text, type });
    setTimeout(() => setMessage({ text: "", type: "" }), 4000);
  };

  const handleEditToggle = () => {
    if (isEditing) {
      setFormData({
        warehouse_address: company.warehouse_address || "",
        work_day_start: company.work_day_start || "08:00",
        work_day_end: company.work_day_end || "18:00",
      });
    }
    setIsEditing(!isEditing);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await axios.put("/companies/me", formData);
      showMessage("Дані компанії успішно оновлено", "success");
      setIsEditing(false);
      fetchCompany();
    } catch (error) {
      showMessage(error.response?.data?.detail || "Помилка оновлення", "error");
    }
  };

  if (!company) {
    return (
      <div className="p-6 h-full flex flex-col bg-gray-50 items-center justify-center">
        <div className="text-gray-500 font-medium">Завантаження...</div>
      </div>
    );
  }

  return (
    <div className="p-6 h-full flex flex-col bg-gray-50">
      <div className="flex justify-between items-center mb-6">
        <button onClick={onBack} className="text-gray-500 hover:text-black font-bold text-lg">← Назад</button>
        <h2 className="text-2xl font-bold text-gray-800 flex items-center gap-2">
            
          <Building className="w-6 h-6 text-green-600" />
          Профіль компанії
        </h2>
      </div>

      {message.text && (
        <div className={`mb-4 p-4 rounded-lg flex items-center border ${
          message.type === "success" 
            ? "bg-green-50 border-green-200 text-green-700" 
            : "bg-red-50 border-red-200 text-red-700"
        }`}>
          <span className="font-medium">{message.text}</span>
        </div>
      )}

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
        <div className="flex justify-between items-start mb-6 pb-4 border-b border-gray-100">
          <div>
            <h3 className="text-xl font-bold text-gray-900">{company.name}</h3>
            <p className="text-sm text-gray-500 mt-1">ID Компанії: #{company.id}</p>
          </div>
          {!isEditing && (
            <button
              onClick={handleEditToggle}
              className="px-4 py-2 text-blue-600 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors font-medium flex items-center gap-2"
            >
              <Edit2 className="w-4 h-4" />
              Редагувати
            </button>
          )}
        </div>

        {isEditing ? (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                <MapPin className="w-4 h-4 text-gray-500" />
                Адреса складу (Базова точка)
              </label>
              <input
                type="text"
                value={formData.warehouse_address}
                onChange={(e) => setFormData({ ...formData, warehouse_address: e.target.value })}
                className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
                placeholder="Введіть повну адресу..."
                required
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-500" />
                  Початок робочого дня
                </label>
                <input
                  type="time"
                  value={formData.work_day_start}
                  onChange={(e) => setFormData({ ...formData, work_day_start: e.target.value })}
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-2">
                  <Clock className="w-4 h-4 text-gray-500" />
                  Кінець робочого дня
                </label>
                <input
                  type="time"
                  value={formData.work_day_end}
                  onChange={(e) => setFormData({ ...formData, work_day_end: e.target.value })}
                  className="w-full border-gray-300 rounded-md shadow-sm focus:ring-blue-500 focus:border-blue-500 p-2.5 border bg-gray-50"
                  required
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
              <button
                type="button"
                onClick={handleEditToggle}
                className="px-4 py-2.5 border border-gray-300 rounded-md text-gray-700 hover:bg-gray-100 transition-colors font-medium flex items-center gap-2"
              >
                <X className="w-4 h-4" />
                Скасувати
              </button>
              <button
                type="submit"
                className="px-4 py-2.5 bg-blue-600 text-white rounded-md hover:bg-blue-700 transition-colors font-medium flex items-center gap-2 shadow-sm"
              >
                <Save className="w-4 h-4" />
                Зберегти зміни
              </button>
            </div>
          </form>
        ) : (
          <div className="space-y-6">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-gray-100 rounded-lg text-gray-600 mt-0.5">
                <MapPin className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Адреса складу (Базова точка)</p>
                <p className="text-base text-gray-900 font-medium">
                  {company.warehouse_address || "Не вказано"}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3">
              <div className="p-2 bg-gray-100 rounded-lg text-gray-600 mt-0.5">
                <Clock className="w-5 h-5" />
              </div>
              <div>
                <p className="text-sm font-medium text-gray-500 mb-1">Графік роботи</p>
                <p className="text-base text-gray-900 font-medium">
                  {company.work_day_start} - {company.work_day_end}
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}