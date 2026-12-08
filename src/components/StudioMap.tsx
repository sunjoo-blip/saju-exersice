"use client";

/**
 * 오붓 맞춤 스튜디오 지도 — 네이버 지도 v3 (오붓 앱 지도와 같은 느낌).
 * - NEXT_PUBLIC_NAVER_MAP_CLIENT_ID (NCP Maps 의 ncpKeyId) 필요.
 *   NCP 콘솔에서 이 서비스 도메인(vercel)을 Web 서비스 URL 로 등록해야 지도가 뜹니다.
 * - 키가 없거나 로드에 실패하면 onUnavailable 을 불러 목록 UI 로 대체합니다.
 */

import { useEffect, useRef, useState } from "react";
import type { Studio } from "@/lib/studios/areas";

/* eslint-disable @typescript-eslint/no-explicit-any */
declare global {
  interface Window {
    naver?: any;
  }
}

const KEY = process.env.NEXT_PUBLIC_NAVER_MAP_CLIENT_ID;
let loader: Promise<any> | null = null;

function loadNaver(): Promise<any> {
  if (window.naver?.maps) return Promise.resolve(window.naver);
  if (!KEY) return Promise.reject(new Error("no key"));
  if (!loader) {
    loader = new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = `https://oapi.map.naver.com/openapi/v3/maps.js?ncpKeyId=${KEY}`;
      s.async = true;
      s.onload = () =>
        window.naver?.maps ? resolve(window.naver) : reject(new Error("no maps"));
      s.onerror = () => {
        loader = null;
        reject(new Error("load failed"));
      };
      document.head.appendChild(s);
    });
  }
  return loader;
}

export const NAVER_MAP_ENABLED = Boolean(KEY);

function escapeHtml(t: string) {
  return t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}

function pinHtml(title: string, active: boolean) {
  const bg = active ? "#2b2622" : "#fbf8f2";
  const fg = active ? "#fbf8f2" : "#2b2622";
  const dot = active ? "#2b2622" : "#fbf8f2";
  const label = escapeHtml(title.length > 12 ? `${title.slice(0, 12)}…` : title);
  return `<div style="display:flex;flex-direction:column;align-items:center;transform:translate(-50%,-100%);cursor:pointer">
    <div style="width:22px;height:22px;border-radius:50% 50% 50% 0;transform:rotate(-45deg);background:${dot};border:2px solid #2b2622"></div>
    <div style="margin-top:4px;padding:3px 8px;border-radius:8px;background:${bg};color:${fg};font:700 12px/1.3 'Noto Sans KR',sans-serif;white-space:nowrap;border:1.5px solid #2b2622">${label}</div>
  </div>`;
}

export default function StudioMap({
  center,
  studios,
  selected,
  onSelect,
  onUnavailable,
}: {
  center: { lat: number; lng: number };
  studios: Studio[];
  selected: string | null;
  onSelect: (slug: string) => void;
  onUnavailable: () => void;
}) {
  const el = useRef<HTMLDivElement>(null);
  const map = useRef<any>(null);
  const markers = useRef<any[]>([]);
  const [ready, setReady] = useState(false);
  const selectedRef = useRef(selected);
  selectedRef.current = selected;

  // 지도 생성 (최초 1회)
  useEffect(() => {
    let cancelled = false;
    loadNaver()
      .then((naver) => {
        if (cancelled || !el.current || map.current) return;
        map.current = new naver.maps.Map(el.current, {
          center: new naver.maps.LatLng(center.lat, center.lng),
          zoom: 13,
          scaleControl: false,
          mapDataControl: false,
          logoControlOptions: { position: naver.maps.Position.BOTTOM_RIGHT },
        });
        setReady(true);
      })
      .catch(() => !cancelled && onUnavailable());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 스튜디오 목록이 바뀔 때만 마커를 새로 만듦
  useEffect(() => {
    const naver = window.naver;
    if (!naver?.maps || !map.current) return;
    markers.current.forEach((m) => m.setMap(null));
    markers.current = studios.map((s) => {
      const on = s.slug === selectedRef.current;
      const m = new naver.maps.Marker({
        position: new naver.maps.LatLng(s.lat, s.lng),
        map: map.current,
        icon: { content: pinHtml(s.title, on) },
        zIndex: on ? 100 : 1,
      });
      naver.maps.Event.addListener(m, "click", () => onSelect(s.slug));
      return m;
    });
  }, [ready, studios, onSelect]);

  // 선택만 바뀌면 바뀐 핀 2개의 모양만 교체 (전체 다시 그리면 깜빡임)
  const prevSelected = useRef<string | null>(null);
  useEffect(() => {
    const prev = prevSelected.current;
    prevSelected.current = selected;
    studios.forEach((s, i) => {
      const m = markers.current[i];
      if (!m || (s.slug !== selected && s.slug !== prev)) return;
      const on = s.slug === selected;
      m.setIcon({ content: pinHtml(s.title, on) });
      m.setZIndex(on ? 100 : 1);
    });
  }, [selected, studios]);

  // 지역/결과가 바뀌면 화면 맞추기
  useEffect(() => {
    const naver = window.naver;
    if (!naver?.maps || !map.current) return;
    if (studios.length === 0) {
      map.current.setCenter(new naver.maps.LatLng(center.lat, center.lng));
      map.current.setZoom(13);
      return;
    }
    const b = new naver.maps.LatLngBounds(
      new naver.maps.LatLng(studios[0].lat, studios[0].lng),
      new naver.maps.LatLng(studios[0].lat, studios[0].lng),
    );
    studios.forEach((s) => b.extend(new naver.maps.LatLng(s.lat, s.lng)));
    map.current.fitBounds(b, { top: 50, right: 40, bottom: 130, left: 40 });
  }, [studios, center.lat, center.lng]);

  return <div ref={el} className="studio-map" aria-label="스튜디오 지도" />;
}
