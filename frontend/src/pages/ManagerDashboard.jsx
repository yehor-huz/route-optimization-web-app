import React, { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut } from 'lucide-react';

import MainMenu from './manager/MainMenu';
import EmployeesSection from './manager/EmployeesSection';
import FleetSection from './manager/FleetSection';
import DeliverySection from './manager/DeliverySection';
import CompanySection from './manager/CompanySection';
import MapSection from './manager/MapSection';

const ManagerDashboard = () => {
    const { user, logout } = useAuth();
    const [activeTab, setActiveTab] = useState('menu'); 

    const renderSection = () => {
        const props = { onBack: () => setActiveTab('menu') };
        
        switch (activeTab) {
            case 'employees': return <EmployeesSection {...props} />;
            case 'fleet':     return <FleetSection {...props} />;
            case 'delivery':  return <DeliverySection {...props} />;
            case 'company':  return <CompanySection {...props} />;
            case 'map':  return <MapSection {...props} />;
            default:          return <MainMenu setActiveTab={setActiveTab} />;
        }
    };

    return (
        <div className="min-h-screen bg-white font-sans text-gray-800">
            <header className="bg-[#56FF2B] p-4 flex justify-between items-center shadow-sm sticky top-0 z-10">
                <div className="flex items-center gap-2 cursor-pointer" onClick={() => setActiveTab('menu')}>
                    <h1 className="text-4xl font-black tracking-tighter border-2 border-black px-1 rounded transform -skew-x-6">ROS.MANAGER</h1>
                </div>
                <div className="flex items-center gap-4 bg-white/20 px-4 py-2 rounded-full">
                    <span className="font-bold text-sm md:text-base">Вітаю, {user.name}</span>
                    <button onClick={logout} className="bg-white p-1 rounded-full hover:bg-gray-100 transition shadow-sm">
                        <LogOut size={18}/>
                    </button>
                </div>
            </header>

            <main className="p-4 md:p-6 max-w-7xl mx-auto h-[calc(100vh-80px)]">
                {renderSection()}
            </main>
        </div>
    );
};

export default ManagerDashboard;