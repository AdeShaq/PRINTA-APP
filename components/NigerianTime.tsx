import React, { useState, useEffect } from 'react';

const NigerianTime: React.FC = () => {
    const [time, setTime] = useState('');

    useEffect(() => {
        const timer = setInterval(() => {
            const now = new Date();
            const timeInNigeria = now.toLocaleString('en-US', {
                timeZone: 'Africa/Lagos',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
                day: 'numeric',
                month: 'short',
            });
            setTime(timeInNigeria);
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    return (
        <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
            {time}
        </div>
    );
};

export default NigerianTime;
