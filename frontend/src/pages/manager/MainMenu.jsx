import React from 'react';
import { PlusCircle, Truck, Users, Building, Map } from 'lucide-react';

const MainMenu = ({ setActiveTab }) => {
    const items = [
        { id: 'delivery',  label: 'Нова доставка', icon: PlusCircle, color: 'text-black'},
        { id: 'fleet',     label: 'Автопарк', icon: Truck, color: 'text-black' },
        { id: 'employees', label: 'Співробітники', icon: Users, color: 'text-black' },
        { id: 'company', label : 'Компанія', icon: Building, color: 'text-black' },
        { id: 'map', label : 'Мапа доставок', icon: Map, color: 'text-black' }
    ];

    return (
        <div className="h-full flex items-center justify-center">
            <div className="flex flex-wrap justify-center gap-8 w-full max-w-5xl px-4">
                {items.map((item) => (
                    <div key={item.id} onClick={() => setActiveTab(item.id)} 
                        
                        className="flex flex-col items-center gap-4 cursor-pointer group transition-all hover:-translate-y-2 w-48 md:w-64">
                        
                        <div className={`p-4 rounded-full transition-colors ${item.highlight ? 'text-[#56FF2B]' : 'group-hover:text-[#56FF2B]'}`}>
                            <item.icon size={80} strokeWidth={1.5} />
                        </div>
                        
                        <div className={`py-4 px-2 rounded-2xl w-full text-center shadow-lg font-black uppercase text-sm border-2 border-transparent group-hover:border-[#56FF2B] bg-[#56FF2B] text-black`}>
                            {item.label}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default MainMenu;