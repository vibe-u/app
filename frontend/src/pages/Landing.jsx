import { lazy, Suspense, useEffect, useRef, useState } from "react";
import About from "../components/about/About";
import Header from "../components/header/Header";
import "./Landing.css";

const ProblemSolution = lazy(() => import("../components/problemSolution/ProblemSolution"));
const Beneficios = lazy(() => import("../components/beneficios/Beneficios"));
const HowItWorks = lazy(() => import("../components/how/HowItWorks"));
const ExploraConecta = lazy(() => import("../components/ExploraConecta/ExploraConecta"));
const Contact = lazy(() => import("../components/contact/Contact"));
const Descarga = lazy(() => import("../components/descarga/Descarga"));
const Footer = lazy(() => import("../components/footer/Footer"));

const DeferredSection = ({ children, minHeight = 260 }) => {
    const sectionRef = useRef(null);
    const [visible, setVisible] = useState(false);

    useEffect(() => {
        const element = sectionRef.current;
        if (!element) return undefined;
        if (!("IntersectionObserver" in window)) {
            setVisible(true);
            return undefined;
        }

        const observer = new IntersectionObserver(([entry]) => {
            if (!entry.isIntersecting) return;
            setVisible(true);
            observer.disconnect();
        }, { rootMargin: "400px 0px" });
        observer.observe(element);
        return () => observer.disconnect();
    }, []);

    return (
        <div ref={sectionRef} style={{ minHeight: visible ? undefined : minHeight }}>
            {visible ? (
                <Suspense fallback={<div style={{ minHeight }} aria-hidden="true" />}>
                    {children}
                </Suspense>
            ) : null}
        </div>
    );
};

const Landing = () => {
    return (
        <>
            <div data-aos="fade-down"><Header /></div>
            <div data-aos="zoom-in" data-aos-duration="1500"><About /></div>
            <DeferredSection minHeight={280}>
                <div data-aos="flip-left" data-aos-duration="1500"><ProblemSolution /></div>
            </DeferredSection>
            <DeferredSection minHeight={420}>
                <div data-aos="zoom-in" data-aos-duration="1500"><Beneficios /></div>
            </DeferredSection>
            <DeferredSection minHeight={520}>
                <div data-aos="fade-down" data-aos-duration="1000"><HowItWorks /></div>
            </DeferredSection>
            <DeferredSection minHeight={520}>
                <div data-aos="zoom-in" data-aos-duration="1500"><ExploraConecta /></div>
            </DeferredSection>
            <DeferredSection minHeight={600}>
                <div data-aos="zoom-in" data-aos-duration="1500"><Contact /></div>
            </DeferredSection>
            <DeferredSection minHeight={130}>
                <div data-aos="fade-down" data-aos-duration="1000"><Descarga /></div>
            </DeferredSection>
            <DeferredSection minHeight={160}><Footer /></DeferredSection>
        </>
    );
};

export default Landing;
