'use client';

import 'mapbox-gl/dist/mapbox-gl.css';

import { X } from 'lucide-react';
import {
  LngLatBounds,
  Map as MapboxMap,
  Marker as MapboxMarker,
  Popup,
} from 'mapbox-gl';
import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import { createPortal } from 'react-dom';
import { Button } from '../ui/button';

export type Marker = {
  id: string;
  label: string;
  position: [longitude: number, latitude: number];
  badge?: number;
  popup: ReactNode;
};

export type MapProps = {
  accessToken: string;
  markers: readonly Marker[];
  loading: ReactNode;
  onUnavailable: () => void;
};

const MAP_STARTUP_TIMEOUT_MS = 10_000;

export function Map({
  accessToken,
  markers,
  loading,
  onUnavailable,
}: MapProps) {
  const [initialCenter] = useState(() => markers[0]?.position);
  const [loadedMap, setLoadedMap] = useState<MapboxMap | null>(null);
  const [activeMarkerId, setActiveMarkerId] = useState<string | null>(null);
  const mapRef = useRef<MapboxMap>(null);

  const mapContainerRef = useCallback(
    (host: HTMLDivElement | null) => {
      if (!host) return;

      // Mapbox mutates its container before WebGL setup can throw.
      const container = document.createElement('div');
      container.className = 'h-full w-full font-sans!';
      host.append(container);

      let map: MapboxMap;
      try {
        map = new MapboxMap({
          container,
          accessToken,
          center: initialCenter,
          zoom: 12,
          cooperativeGestures: true,
        });
      } catch {
        container.remove();
        onUnavailable();
        return;
      }

      mapRef.current = map;
      const startupTimeout = window.setTimeout(
        handleFailure,
        MAP_STARTUP_TIMEOUT_MS
      );
      function stopWatchingStartup() {
        window.clearTimeout(startupTimeout);
        map.off('error', handleFailure);
        map.off('load', handleLoad);
      }
      function handleFailure() {
        stopWatchingStartup();
        onUnavailable();
      }
      function handleLoad() {
        stopWatchingStartup();
        setLoadedMap(map);
      }
      map.on('error', handleFailure);
      map.on('load', handleLoad);
      map.on('webglcontextlost', handleFailure);

      const resizeObserver = new ResizeObserver(() => map.resize());
      resizeObserver.observe(container);

      return () => {
        stopWatchingStartup();
        map.off('webglcontextlost', handleFailure);
        resizeObserver.disconnect();
        mapRef.current = null;
        map.remove();
        container.remove();
      };
    },
    [accessToken, initialCenter, onUnavailable]
  );

  const bounds = new LngLatBounds();
  for (const marker of markers) bounds.extend(marker.position);
  const [west, south, east, north] = bounds.isEmpty()
    ? []
    : bounds.toArray().flat();

  useEffect(() => {
    if (!loadedMap || loadedMap !== mapRef.current || west === undefined)
      return;
    loadedMap.fitBounds([west, south, east, north], {
      padding: 48,
      maxZoom: 13,
      animate: false,
    });
  }, [loadedMap, west, south, east, north]);

  const closeMarker = useCallback((markerId: string) => {
    setActiveMarkerId((activeId) => (activeId === markerId ? null : activeId));
  }, []);

  return (
    <>
      <div
        ref={mapContainerRef}
        inert={!loadedMap}
        className="h-full w-full [&_.mapboxgl-canvas:focus-visible]:outline-2 [&_.mapboxgl-canvas:focus-visible]:-outline-offset-2 [&_.mapboxgl-canvas:focus-visible]:outline-ring"
      />
      {loadedMap
        ? markers.map((marker) => (
            <MapPin
              key={marker.id}
              map={loadedMap}
              marker={marker}
              open={activeMarkerId === marker.id}
              onOpen={setActiveMarkerId}
              onClose={closeMarker}
            />
          ))
        : loading}
    </>
  );
}

function MapPin({
  map,
  marker,
  open,
  onOpen,
  onClose,
}: {
  map: MapboxMap;
  marker: Marker;
  open: boolean;
  onOpen: (markerId: string) => void;
  onClose: (markerId: string) => void;
}) {
  const {
    id,
    label,
    badge,
    popup,
    position: [longitude, latitude],
  } = marker;
  const popupId = useId();
  const buttonRef = useRef<HTMLButtonElement>(null);
  const [pinElement] = useState(() => document.createElement('div'));
  const [popupElement] = useState(() => document.createElement('div'));

  useEffect(() => {
    pinElement.setAttribute('role', 'none');
    const pin = new MapboxMarker({ element: pinElement })
      .setLngLat([longitude, latitude])
      .addTo(map);
    // Mapbox labels custom marker elements by default. The inner button owns the label.
    pinElement.removeAttribute('aria-label');
    return () => {
      pin.remove();
    };
  }, [map, pinElement, longitude, latitude]);

  useEffect(() => {
    if (!open) return;
    const mapPopup = new Popup({
      closeButton: false,
      maxWidth: 'min(16rem, 60%)',
      offset: 20,
      className:
        'z-10 [&_.mapboxgl-popup-tip]:hidden [&_.mapboxgl-popup-content]:rounded-lg! [&_.mapboxgl-popup-content]:border [&_.mapboxgl-popup-content]:bg-popover! [&_.mapboxgl-popup-content]:p-0! [&_.mapboxgl-popup-content]:text-popover-foreground',
    })
      .setLngLat([longitude, latitude])
      .setDOMContent(popupElement)
      .addTo(map);
    const handleClose = () => {
      onClose(id);
      if (document.activeElement === document.body) {
        buttonRef.current?.focus({ preventScroll: true });
      }
    };
    mapPopup.on('close', handleClose);
    return () => {
      mapPopup.off('close', handleClose);
      mapPopup.remove();
      onClose(id);
    };
  }, [id, longitude, latitude, map, onClose, open, popupElement]);

  function closeAndRestoreFocus() {
    onClose(id);
    buttonRef.current?.focus({ preventScroll: true });
  }

  function handleEscape(event: React.KeyboardEvent) {
    if (!open || event.key !== 'Escape') return;
    event.preventDefault();
    event.stopPropagation();
    closeAndRestoreFocus();
  }

  return (
    <>
      {createPortal(
        <Button
          ref={buttonRef}
          type="button"
          size="icon"
          aria-label={label}
          aria-expanded={open}
          aria-controls={open ? popupId : undefined}
          onKeyDown={handleEscape}
          className="size-8 cursor-pointer rounded-full border-2 border-background text-xs tabular-nums shadow-sm aria-expanded:ring-2 aria-expanded:ring-primary"
          onClick={(event) => {
            // Don't let this click reach Mapbox's close-on-map-click handler.
            event.stopPropagation();
            if (open) closeAndRestoreFocus();
            else onOpen(id);
          }}
        >
          {badge ?? (
            <span
              aria-hidden="true"
              className="size-2 rounded-full bg-primary-foreground"
            />
          )}
        </Button>,
        pinElement
      )}
      {open &&
        createPortal(
          <div
            id={popupId}
            role="group"
            aria-label={label}
            className="relative max-h-26 min-w-0 overflow-y-auto overscroll-contain text-sm sm:max-h-40"
            onKeyDown={handleEscape}
          >
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              aria-label="Close popup"
              className="absolute top-1 right-1 text-primary"
              onClick={closeAndRestoreFocus}
            >
              <X aria-hidden="true" />
            </Button>
            {popup}
          </div>,
          popupElement
        )}
    </>
  );
}
