import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { LocateFixed, MapPin, Navigation, Phone, Radio, Route } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import StatusBadge from './StatusBadge';
import { actualPickupAt, beninDateTime, destinationAddressLabel, pickupAddressLabel } from '../lib/trackingUtils';
import type { AdminTrackingDriver, Appointment } from '../lib/types';

interface CoverageZone {
  id: string;
  name: string;
  center: [number, number];
  radiusMeters: number;
  description: string;
}

const COVERAGE_ZONES: CoverageZone[] = [
  {
    id: 'cotonou',
    name: 'Cotonou',
    center: [6.3703, 2.3912],
    radiusMeters: 6200,
    description: 'Zone urbaine principale : Haie Vive, Cadjèhoun, Fidjrossè, Ganhi, Gbégamey, Akpakpa, Zogbo, Agla, Vèdoko.',
  },
  {
    id: 'abomey-calavi',
    name: 'Abomey-Calavi',
    center: [6.4485, 2.3557],
    radiusMeters: 5800,
    description: 'Godomey, Cocotomey, Tankpè, Zogbadjè, Tokpa-Zoungo et campus UAC.',
  },
  {
    id: 'porto-novo',
    name: 'Porto-Novo',
    center: [6.4969, 2.6289],
    radiusMeters: 4800,
    description: 'Zone couverte Grand-Nokoué Est.',
  },
];

interface AdminTrackingMapProps {
  drivers: AdminTrackingDriver[];
  activeDeliveries: Appointment[];
  selectedDelivery: Appointment | null;
  selectedDriverId: string | null;
  onSelectDriver: (driverId: string) => void;
  onOpenDeliveryDetail: (delivery: Appointment) => void;
}

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function initials(name: string): string {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0] ?? '').join('').toUpperCase() || 'SY';
}

export default function AdminTrackingMap({
  drivers,
  activeDeliveries,
  selectedDelivery,
  selectedDriverId,
  onSelectDriver,
  onOpenDeliveryDetail,
}: AdminTrackingMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerGroupRef = useRef<L.LayerGroup | null>(null);
  const [showZones, setShowZones] = useState(true);
  const [showRoutes, setShowRoutes] = useState(true);

  const activeByDriver = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const delivery of activeDeliveries) {
      const list = map.get(delivery.providerId) ?? [];
      list.push(delivery);
      map.set(delivery.providerId, list);
    }
    return map;
  }, [activeDeliveries]);

  const gpsDrivers = useMemo(
    () => drivers.filter((driver) => driver.location !== null),
    [drivers],
  );

  const focusedDriver = useMemo(
    () => drivers.find((driver) => driver.id === (selectedDriverId ?? selectedDelivery?.providerId ?? null)) ?? null,
    [drivers, selectedDelivery?.providerId, selectedDriverId],
  );

  const focusedDelivery = useMemo(() => {
    if (selectedDelivery) return selectedDelivery;
    if (!focusedDriver) return null;
    const list = activeByDriver.get(focusedDriver.id) ?? [];
    return list.find((item) => item.status === 'in_progress') ?? list[0] ?? null;
  }, [activeByDriver, focusedDriver, selectedDelivery]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return undefined;
    const map = L.map(containerRef.current, {
      center: [6.392, 2.39],
      zoom: 12,
      zoomControl: true,
    });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);
    const layerGroup = L.layerGroup().addTo(map);
    mapRef.current = map;
    layerGroupRef.current = layerGroup;

    return () => {
      map.remove();
      mapRef.current = null;
      layerGroupRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const group = layerGroupRef.current;
    if (!map || !group) return;
    group.clearLayers();

    const boundsPoints: L.LatLngExpression[] = [];

    if (showZones) {
      for (const zone of COVERAGE_ZONES) {
        const zoneDeliveries = activeDeliveries.filter((item) =>
          `${item.pickupCity} ${item.destinationCity} ${item.address}`.toLocaleLowerCase().includes(zone.name.toLocaleLowerCase()),
        );
        const circle = L.circle(zone.center, {
          radius: zone.radiusMeters,
          color: '#1570EF',
          weight: 1.5,
          dashArray: '6 5',
          fillColor: '#1570EF',
          fillOpacity: zoneDeliveries.length > 0 ? 0.12 : 0.05,
        });
        circle.bindPopup(
          `<div class="sylas-map-popup">
            <strong>Zone couverte · ${escapeHtml(zone.name)}</strong>
            <p>${escapeHtml(zone.description)}</p>
            <span>${zoneDeliveries.length} livraison(s) active(s) sur cette zone</span>
          </div>`,
        );
        circle.addTo(group);
      }
    }

    for (const driver of gpsDrivers) {
      if (!driver.location) continue;
      const point: L.LatLngExpression = [driver.location.latitude, driver.location.longitude];
      boundsPoints.push(point);
      const driverDeliveries = activeByDriver.get(driver.id) ?? [];
      const currentDelivery = driverDeliveries.find((item) => item.status === 'in_progress') ?? driverDeliveries[0] ?? null;
      const isSelected = focusedDriver?.id === driver.id;

      const marker = L.marker(point, {
        icon: L.divIcon({
          className: 'sylas-driver-pin-wrap',
          html: `<span class="sylas-driver-pin ${isSelected ? 'selected' : ''} ${currentDelivery ? 'busy' : ''}">${escapeHtml(initials(driver.name))}</span>`,
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        }),
      });
      marker.on('click', () => onSelectDriver(driver.id));
      marker.bindPopup(
        `<div class="sylas-map-popup">
          <strong>${escapeHtml(driver.name)}</strong>
          <span>${escapeHtml(driver.phone || 'Téléphone non renseigné')}</span>
          <span>${currentDelivery ? `Livraison #${escapeHtml(currentDelivery.id.slice(0, 8).toUpperCase())} (${escapeHtml(currentDelivery.status)})` : 'Aucune course active'}</span>
          <small>GPS réel : ${driver.location.latitude.toFixed(5)}, ${driver.location.longitude.toFixed(5)} · ${escapeHtml(beninDateTime(driver.location.updatedAt))}</small>
        </div>`,
      );
      marker.addTo(group);
    }

    if (focusedDelivery) {
      if (focusedDelivery.pickupCoordinates) {
        const pickupPoint: L.LatLngExpression = [
          focusedDelivery.pickupCoordinates.latitude,
          focusedDelivery.pickupCoordinates.longitude,
        ];
        boundsPoints.push(pickupPoint);
        L.marker(pickupPoint, {
          icon: L.divIcon({
            className: 'sylas-endpoint-pin-wrap',
            html: '<span class="sylas-endpoint-pin pickup">D</span>',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          }),
        })
          .bindPopup(
            `<div class="sylas-map-popup"><strong>Point de récupération</strong><p>${escapeHtml(pickupAddressLabel(focusedDelivery))}</p></div>`,
          )
          .addTo(group);
      }

      if (focusedDelivery.destinationCoordinates) {
        const destPoint: L.LatLngExpression = [
          focusedDelivery.destinationCoordinates.latitude,
          focusedDelivery.destinationCoordinates.longitude,
        ];
        boundsPoints.push(destPoint);
        L.marker(destPoint, {
          icon: L.divIcon({
            className: 'sylas-endpoint-pin-wrap',
            html: '<span class="sylas-endpoint-pin destination">A</span>',
            iconSize: [28, 28],
            iconAnchor: [14, 14],
          }),
        })
          .bindPopup(
            `<div class="sylas-map-popup"><strong>Destination</strong><p>${escapeHtml(destinationAddressLabel(focusedDelivery))}</p></div>`,
          )
          .addTo(group);
      }

      if (showRoutes && focusedDelivery.routePoints.length > 1) {
        const coords: L.LatLngExpression[] = focusedDelivery.routePoints.map((pt) => [pt.latitude, pt.longitude]);
        boundsPoints.push(...coords);
        L.polyline(coords, { color: '#1570EF', weight: 4, opacity: 0.85 }).addTo(group);
      }
    }

    if (boundsPoints.length === 1) {
      map.setView(boundsPoints[0], 14, { animate: true });
    } else if (boundsPoints.length > 1) {
      map.fitBounds(L.latLngBounds(boundsPoints), { padding: [40, 40], maxZoom: 15 });
    }
  }, [activeByDriver, activeDeliveries, focusedDelivery, focusedDriver?.id, gpsDrivers, onSelectDriver, showRoutes, showZones]);

  return (
    <section className="panel admin-panel admin-map-panel">
      <div className="admin-panel-title">
        <h2><MapPin size={19} /> Carte opérationnelle &amp; zones couvertes</h2>
        <div className="admin-map-controls">
          <button
            type="button"
            className={`admin-map-chip ${showZones ? 'active' : ''}`}
            onClick={() => setShowZones((value) => !value)}
          >
            Zones couvertes ({COVERAGE_ZONES.length})
          </button>
          <button
            type="button"
            className={`admin-map-chip ${showRoutes ? 'active' : ''}`}
            onClick={() => setShowRoutes((value) => !value)}
          >
            <Route size={13} /> Trajets GPS
          </button>
        </div>
      </div>

      <div className={`admin-gps-banner ${gpsDrivers.length > 0 ? 'live' : 'waiting'}`}>
        <Radio size={16} />
        {gpsDrivers.length > 0 ? (
          <span>
            <strong>{gpsDrivers.length} livreur{gpsDrivers.length > 1 ? 's' : ''} géolocalisé{gpsDrivers.length > 1 ? 's' : ''} en temps réel.</strong>{' '}
            Cliquez sur un marqueur de livreur ou sur sa fiche à droite pour inspecter la livraison associée.
          </span>
        ) : (
          <span>
            <strong>Suivi GPS en attente d’activation par les livreurs :</strong> aucune position GPS réelle n’a encore été transmise. Les zones couvertes ci-dessous sont réelles et aucune coordonnée fictive n’est simulée.
          </span>
        )}
      </div>

      <div className="admin-map-layout">
        <div className="admin-map-stage">
          <div ref={containerRef} className="admin-leaflet-canvas" aria-label="Carte géographique de suivi des livraisons Sylas" />
          <div className="admin-map-legend">
            <span><i className="dot driver" /> Position GPS réelle livreur</span>
            <span><i className="dot pickup" /> Point de récupération (si géolocalisé)</span>
            <span><i className="dot destination" /> Destination (si géolocalisée)</span>
            <span><i className="dot zone" /> Zone couverte Sylas</span>
          </div>
        </div>

        <aside className="admin-map-sidebar">
          <div className="admin-map-sidebar-head">
            <strong>Livreurs actifs ({drivers.length})</strong>
            <small>{gpsDrivers.length} avec GPS · {drivers.length - gpsDrivers.length} sans GPS</small>
          </div>
          <div className="admin-map-driver-list">
            {drivers.length === 0 ? (
              <p className="admin-muted">Aucun livreur actif enregistré.</p>
            ) : (
              drivers.map((driver) => {
                const assigned = activeByDriver.get(driver.id) ?? [];
                const activeJob = assigned.find((item) => item.status === 'in_progress') ?? assigned[0] ?? null;
                const isSelected = focusedDriver?.id === driver.id;
                return (
                  <button
                    type="button"
                    key={driver.id}
                    className={`admin-map-driver-item ${isSelected ? 'selected' : ''}`}
                    onClick={() => onSelectDriver(driver.id)}
                  >
                    <div className="admin-map-driver-top">
                      <strong>{driver.name}</strong>
                      <span className={`admin-gps-pill ${driver.location ? 'live' : 'off'}`}>
                        <LocateFixed size={11} /> {driver.location ? 'GPS actif' : 'GPS inactif'}
                      </span>
                    </div>
                    <small>{driver.phone || 'Téléphone non renseigné'} · {driver.city || 'Zone non précisée'}</small>
                    <small>
                      {activeJob
                        ? `#${activeJob.id.slice(0, 8).toUpperCase()} · ${destinationAddressLabel(activeJob)}`
                        : 'Aucune livraison active assignée'}
                    </small>
                  </button>
                );
              })
            )}
          </div>

          {focusedDriver && (
            <div className="admin-map-selection-card">
              <div className="admin-map-selection-head">
                <strong><Navigation size={14} /> {focusedDriver.name}</strong>
                {focusedDelivery && <StatusBadge status={focusedDelivery.status} />}
              </div>
              <p><Phone size={13} /> {focusedDriver.phone || 'Téléphone non renseigné'}</p>
              <p>
                <LocateFixed size={13} />{' '}
                {focusedDriver.location
                  ? `${focusedDriver.location.latitude.toFixed(5)}, ${focusedDriver.location.longitude.toFixed(5)} · MAJ ${beninDateTime(focusedDriver.location.updatedAt)}`
                  : 'Aucune position GPS transmise par le livreur'}
              </p>
              {focusedDelivery ? (
                <>
                  <p><strong>Livraison #{focusedDelivery.id.slice(0, 8).toUpperCase()}</strong> · {focusedDelivery.serviceTitle}</p>
                  <p>Départ : {pickupAddressLabel(focusedDelivery)}</p>
                  <p>Arrivée : {destinationAddressLabel(focusedDelivery)}</p>
                  <p>Récupération réelle : {beninDateTime(actualPickupAt(focusedDelivery), 'Non encore récupéré')}</p>
                  <button
                    type="button"
                    className="button primary small"
                    onClick={() => onOpenDeliveryDetail(focusedDelivery)}
                  >
                    Ouvrir la fiche détaillée
                  </button>
                </>
              ) : (
                <p className="admin-muted">Ce livreur n’a pas de livraison active en ce moment.</p>
              )}
            </div>
          )}
        </aside>
      </div>
    </section>
  );
}
