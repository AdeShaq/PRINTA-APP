import React, { useState, useEffect } from 'react';

const NigerianTime: React.FC = () => {
    const [time, setTime] = useState('');

    // Lagos time to the minute; it does not need to tick every second.
    useEffect(() => {
        const tick = () => setTime(new Date().toLocaleString('en-NG', {
            timeZone: 'Africa/Lagos', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', hour12: true,
        }));
        tick();
        const timer = setInterval(tick, 15000);
        return () => clearInterval(timer);
    }, []);

    return <span title="Time in Lagos">{time}</span>;
};

export default NigerianTime;
