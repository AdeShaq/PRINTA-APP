import React, { useState, useEffect } from 'react';

const NigerianTimeClock: React.FC = () => {
    const [time, setTime] = useState('');

    useEffect(() => {
        const timer = setInterval(() => {
            const now = new Date();
            const options: Intl.DateTimeFormatOptions = {
                timeZone: 'Africa/Lagos',
                year: 'numeric',
                month: 'short',
                day: 'numeric',
                hour: '2-digit',
                minute: '2-digit',
                second: '2-digit',
                hour12: true,
            };
            setTime(now.toLocaleString('en-US', options));
        }, 1000);

        return () => clearInterval(timer);
    }, []);

    return (
        <div className="text-sm text-gray-600">
            {time}
        </div>
    );
};

export default NigerianTimeClock;
