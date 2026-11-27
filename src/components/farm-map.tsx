"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from "react-leaflet";
import "leaflet/dist/leaflet.css";
import type { FarmLocation } from "./app-context";

interface FarmMapProps {
  location: FarmLocation;
  onChange: (loc: FarmLocation) => void;
}

function MapClickHandler({
  onSelect,
}: {
  onSelect: (loc: FarmLocation) => void;
}) {
  useMapEvents({
    click(event) {
      onSelect({
        latitude: event.latlng.lat,
        longitude: event.latlng.lng,
      });
    },
  });
  return null;
}

function MapRecenter({ location }: { location: FarmLocation }) {
  const map = useMap();
  useEffect(() => {
    map.setView([location.latitude, location.longitude], map.getZoom(), {
      animate: true,
    });
  }, [location.latitude, location.longitude, map]);
  return null;
}

export default function FarmMap({ location, onChange }: FarmMapProps) {
  const pinIcon = useMemo(
    () =>
      L.divIcon({
        className: "kisansaathi-pin",
        html: `<div style="width:32px;height:32px;border-radius:9999px;background:#15803d;border:3px solid #ffffff;box-shadow:0 4px 10px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;">
          <div style="width:10px;height:10px;border-radius:9999px;background:#fef08a;"></div>
        </div>`,
        iconSize: [32, 32],
        iconAnchor: [16, 16],
      }),
    []
  );

  return (
    <div className="overflow-hidden rounded-2xl border-2 border-border shadow-sm">
      <MapContainer
        center={[location.latitude, location.longitude]}
        zoom={8}
        scrollWheelZoom={true}
        className="h-[280px] w-full sm:h-[320px]"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <MapClickHandler onSelect={onChange} />
        <MapRecenter location={location} />
        <Marker
          position={[location.latitude, location.longitude]}
          icon={pinIcon}
          draggable={true}
          eventHandlers={{
            dragend: (event) => {
              const marker = event.target as L.Marker;
              const pos = marker.getLatLng();
              onChange({ latitude: pos.lat, longitude: pos.lng });
            },
          }}
        />
      </MapContainer>
    </div>
  );
}
