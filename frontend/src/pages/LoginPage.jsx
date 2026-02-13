import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom'; // <--- 1. Імпорт навігації

const LoginPage = () => {
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [error, setError] = useState('');
    
    // Дістаємо user, щоб слідкувати за його станом
    const { login, user } = useAuth(); 
    const navigate = useNavigate(); // <--- 2. Ініціалізація

    // <--- 3. ЕФЕКТ: Як тільки з'являється user (успішний вхід), перекидаємо його
    useEffect(() => {
        if (user) {
            if (user.role === 'manager') {
                navigate('/manager');
            } else if (user.role === 'driver') {
                navigate('/driver');
            }
        }
    }, [user, navigate]);

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        
        // Викликаємо функцію. Якщо ок, то AuthContext оновить змінну "user",
        // спрацює useEffect вище, і нас перекине.
        const success = await login(username, password);
        
        if (!success) {
            setError('Невірний логін або пароль');
        }
    };

    return (
        <div className="min-h-screen flex items-center justify-center bg-gray-100 font-sans">
            <div className="bg-white p-8 rounded-3xl shadow-xl w-96 border-t-8 border-[#4ADE80]">
                <h2 className="text-3xl font-bold mb-6 text-center text-gray-800">ROS Login</h2>
                
                {error && (
                    <div className="bg-red-100 border border-red-400 text-red-700 px-4 py-3 rounded relative mb-4 text-sm text-center">
                        {error}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="flex flex-col gap-4">
                    <div>
                        <input 
                            type="text" 
                            placeholder="Логін" 
                            className="w-full p-3 border border-gray-300 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#4ADE80] transition"
                            value={username} 
                            onChange={e => setUsername(e.target.value)}
                            required
                        />
                    </div>
                    <div>
                        <input 
                            type="password" 
                            placeholder="Пароль" 
                            className="w-full p-3 border border-gray-300 rounded-xl bg-gray-50 focus:outline-none focus:ring-2 focus:ring-[#4ADE80] transition"
                            value={password} 
                            onChange={e => setPassword(e.target.value)}
                            required
                        />
                    </div>
                    <button 
                        type="submit" 
                        className="w-full bg-[#4ADE80] text-black font-bold py-3 rounded-xl hover:brightness-95 transition shadow-md active:scale-95"
                    >
                        Увійти
                    </button>
                </form>
                
                <div className="mt-6 text-xs text-gray-400 text-center">
                    <p className="font-semibold">Demo credentials:</p>
                    <p>manager / manager123</p>
                    <p>driver / driver123</p>
                </div>
            </div>
        </div>
    );
};

export default LoginPage;