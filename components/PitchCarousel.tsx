import React, { useState, useEffect } from 'react';

const pitches = [
    "Tired of wrestling with USB sticks?",
    "Scan a QR code. Send your file. Simple.",
    "The fastest way from your phone to the printer.",
    "Receive print jobs instantly from any customer.",
    "No more email attachments. No more Bluetooth pairing.",
    "Simplify your print workflow.",
    "Go from file to physical copy in seconds.",
    "Impress your customers with modern service.",
    "Your personal, QR-powered print assistant.",
    "Effortless file transfers for print shops.",
    "Manage your entire queue in one place.",
    "Unlock a smarter way to print.",
    "The bridge between your customer's phone and your printer.",
    "Secure, fast, and reliable file delivery.",
    "Join the print evolution.",
];

const PitchCarousel: React.FC = () => {
    const [currentIndex, setCurrentIndex] = useState(0);
    const [isVisible, setIsVisible] = useState(true);

    useEffect(() => {
        const intervalId = setInterval(() => {
            setIsVisible(false); // Start fade out
            setTimeout(() => {
                setCurrentIndex((prevIndex) => (prevIndex + 1) % pitches.length);
                setIsVisible(true); // Start fade in
            }, 500); // Half a second for fade out transition
        }, 2000); // Change text every 2 seconds (1s word + 0.5s fade-out + 0.5s fade-in)

        return () => clearInterval(intervalId);
    }, []);

    return (
        <p className="text-center text-slate-600 transition-opacity duration-500" style={{ opacity: isVisible ? 1 : 0 }}>
            {pitches[currentIndex]}
        </p>
    );
};

export default PitchCarousel;
