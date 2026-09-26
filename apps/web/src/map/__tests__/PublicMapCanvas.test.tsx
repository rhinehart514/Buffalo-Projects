import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { PublicMapBounds, PublicMapItem } from "../types";

const maplibreMock = vi.hoisted(() => {
  type MapFeatureProperties = {
    cluster_id?: number;
    count?: number;
    eventCount?: number;
    id?: string;
    jobCount?: number;
    locationLabel?: string;
    title?: string;
  };
  type MapEventPayload = {
    error?: Error;
    features?: Array<{
      id?: number;
      properties?: MapFeatureProperties;
    }>;
    lngLat?: { lng: number; lat: number };
  };
  type Listener = (payload?: MapEventPayload) => void;
  type MapSourceOptions = object;
  type MapLayer = object;
  type MapControl = object;
  type MapLngLat = [number, number] | { lng: number; lat: number };
  type MapOptions = { container: HTMLElement };

  class GeoJSONSourceMock {
    readonly options: unknown;
    readonly setData = vi.fn();
    readonly getClusterExpansionZoom = vi.fn(async () => 14.5);

    constructor(options: MapSourceOptions) {
      this.options = options;
    }
  }

  class MapMock {
    static readonly instances: MapMock[] = [];
    static shouldThrow = false;
    static throwNeighborhood = false;
    static projectOutside = false;
    readonly options: MapOptions;
    readonly listeners = new Map<string, Set<Listener>>();
    readonly sources = new Map<string, GeoJSONSourceMock>();
    readonly layers: unknown[] = [];
    readonly controls: unknown[] = [];
    readonly easeTo = vi.fn();
    readonly setPaintProperty = vi.fn();
    readonly setLayoutProperty = vi.fn();
    readonly setFeatureState = vi.fn();
    readonly remove = vi.fn(() => {
      this.removed = true;
    });
    removed = false;
    styleLoaded = false;
    zoom = 12;
    private readonly container: HTMLElement;

    constructor(options: MapOptions) {
      if (MapMock.shouldThrow) {
        throw new Error("MapLibre could not initialize");
      }
      this.options = options;
      this.container = options.container;
      Object.defineProperty(this.container, "clientWidth", {
        configurable: true,
        value: 800,
      });
      Object.defineProperty(this.container, "clientHeight", {
        configurable: true,
        value: 520,
      });
      MapMock.instances.push(this);
    }

    addControl(control: MapControl): this {
      this.controls.push(control);
      return this;
    }

    addSource(id: string, options: MapSourceOptions): this {
      if (
        id === "buffalo-planning-neighborhoods" &&
        MapMock.throwNeighborhood
      ) {
        throw new Error("neighborhood source unavailable");
      }
      this.sources.set(id, new GeoJSONSourceMock(options));
      return this;
    }

    addLayer(layer: MapLayer): this {
      this.layers.push(layer);
      return this;
    }

    getSource(id: string): GeoJSONSourceMock | undefined {
      return this.sources.get(id);
    }

    getStyle() {
      return {
        layers: [
          { id: "background", type: "background" },
          { id: "water", type: "fill" },
          { id: "park-landcover", type: "fill" },
          { id: "building", type: "fill" },
          { id: "waterway", type: "line" },
          { id: "road", type: "line" },
          { id: "boundary", type: "line" },
          { id: "highway-shield", type: "symbol" },
          { id: "place-label", type: "symbol" },
        ],
      };
    }

    getBounds() {
      return {
        getWest: () => -79,
        getSouth: () => 42.7,
        getEast: () => -78.6,
        getNorth: () => 43.1,
      };
    }

    getContainer(): HTMLElement {
      return this.container;
    }

    getCanvas() {
      return { style: this.container.style };
    }

    getZoom(): number {
      return this.zoom;
    }

    isStyleLoaded(): boolean {
      return this.styleLoaded;
    }

    project(): { x: number; y: number } {
      return MapMock.projectOutside ? { x: 0, y: 0 } : { x: 400, y: 260 };
    }

    on(
      event: string,
      layerOrListener: string | Listener,
      maybeListener?: Listener,
    ): this {
      const key = maybeListener ? `${event}:${String(layerOrListener)}` : event;
      // SAFETY: the overload without a layer always supplies the listener in this position.
      const listener = maybeListener ?? (layerOrListener as Listener);
      if (!listener) {
        return this;
      }
      const listeners = this.listeners.get(key) ?? new Set<Listener>();
      listeners.add(listener);
      this.listeners.set(key, listeners);
      return this;
    }

    once(event: string, listener: Listener): this {
      const onceListener: Listener = (payload) => {
        this.off(event, onceListener);
        listener(payload);
      };
      return this.on(event, onceListener);
    }

    off(
      event: string,
      layerOrListener: string | Listener,
      maybeListener?: Listener,
    ): this {
      const key = maybeListener ? `${event}:${String(layerOrListener)}` : event;
      // SAFETY: the overload without a layer always supplies the listener in this position.
      const listener = maybeListener ?? (layerOrListener as Listener);
      if (listener) {
        this.listeners.get(key)?.delete(listener);
      }
      return this;
    }

    emit(event: string, payload?: MapEventPayload): void {
      if (event === "style.load") {
        this.styleLoaded = true;
      }
      for (const listener of this.listeners.get(event) ?? []) {
        listener(payload);
      }
    }

    setZoom(nextZoom: number): void {
      this.zoom = nextZoom;
    }
  }

  class MarkerMock {
    static readonly instances: MarkerMock[] = [];
    readonly element: HTMLElement;
    readonly remove = vi.fn(() => {
      this.element.remove();
      this.removed = true;
    });
    removed = false;
    lngLat: unknown;

    constructor(options: { element: HTMLElement }) {
      this.element = options.element;
      MarkerMock.instances.push(this);
    }

    setLngLat(lngLat: MapLngLat): this {
      this.lngLat = lngLat;
      return this;
    }

    addTo(map: MapMock): this {
      map.getContainer().append(this.element);
      return this;
    }
  }

  class PopupMock {
    static readonly instances: PopupMock[] = [];
    private content: HTMLElement | null = null;
    private map: MapMock | null = null;
    readonly remove = vi.fn(() => {
      this.content?.remove();
    });
    readonly setText = vi.fn((text: string) => {
      const content = document.createElement("div");
      content.textContent = text;
      this.content = content;
      return this;
    });
    readonly setLngLat = vi.fn(() => this);
    readonly setDOMContent = vi.fn((content: HTMLElement) => {
      this.content = content;
      return this;
    });
    readonly addTo = vi.fn((map: MapMock) => {
      this.map = map;
      if (this.content && !this.content.isConnected) {
        map.getContainer().append(this.content);
      }
      return this;
    });

    constructor() {
      PopupMock.instances.push(this);
    }
  }

  class ScaleControlMock {}

  return {
    setWorkerUrl: vi.fn(),
    GeoJSONSource: GeoJSONSourceMock,
    Map: MapMock,
    Marker: MarkerMock,
    Popup: PopupMock,
    ScaleControl: ScaleControlMock,
  };
});

// SAFETY: MapLibre owns the browser/WebGL boundary; this test double only records the component's map events.
// oxlint-disable-next-line anti-slop/no-module-mocking -- SAFETY: MapLibre is a browser/provider boundary; this mock exposes only the component's exercised interface.
vi.mock("maplibre-gl", () => maplibreMock);

import { PublicMapCanvas } from "../PublicMapCanvas";

const addressGeometry = {
  coordinates: [-78.8784, 42.8864] as const,
  precision: "address" as const,
  label: "469 Franklin Street",
  provider: "openstreetmap-nominatim" as const,
  confidence: 0.98,
  verifiedAt: "2026-08-17",
};
const areaGeometry = {
  coordinates: [-78.9, 42.91] as const,
  precision: "area" as const,
  label: "Allentown area",
  provider: "curated-area" as const,
  confidence: 0.72,
  verifiedAt: "2026-08-17",
};

const items: PublicMapItem[] = [
  {
    id: "job:1",
    kind: "job",
    title: "Civic designer",
    organization: "City studio",
    summary: "Apply with the source.",
    locationLabel: addressGeometry.label,
    facts: ["Buffalo area"],
    sourceName: "City studio",
    sourceUrl: "https://example.com/job",
    detailPath: "/jobs/1",
    image: null,
    markerImage: null,
    date: null,
    freshnessLabel: "Checked Aug 12",
    geometry: addressGeometry,
    openings: [
      {
        id: "opening:1",
        title: "Civic designer",
        description: null,
        detailPath: "/jobs/1",
        sourceUrl: "https://example.com/job",
        locationLabel: addressGeometry.label,
        compensation: null,
        deadline: null,
        freshnessLabel: "Checked Aug 12",
        opportunityKind: "job",
        sector: "civic",
        workMode: "hybrid",
        employmentType: "full-time",
        annualMinimumPay: null,
        noDegreeRequired: false,
        skills: [],
      },
      {
        id: "opening:2",
        title: "Civic designer, second opening",
        description: null,
        detailPath: "/jobs/1",
        sourceUrl: "https://example.com/job",
        locationLabel: addressGeometry.label,
        compensation: null,
        deadline: null,
        freshnessLabel: "Checked Aug 12",
        opportunityKind: "job",
        sector: "civic",
        workMode: "hybrid",
        employmentType: "full-time",
        annualMinimumPay: null,
        noDegreeRequired: false,
        skills: [],
      },
    ],
  },
  {
    id: "event:1",
    kind: "event",
    title: "Build night",
    organization: "Hosted by Makers Buffalo",
    summary: "For local builders.",
    locationLabel: areaGeometry.label,
    facts: ["Buffalo area"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/event",
    detailPath: "/events/1",
    image: null,
    markerImage: null,
    date: "2026-08-20",
    freshnessLabel: "Host-published event",
    geometry: areaGeometry,
  },
  {
    id: "venue:1",
    kind: "venue",
    title: "Makers Buffalo",
    organization: "Makers Buffalo",
    summary: "A local place.",
    locationLabel: addressGeometry.label,
    facts: ["469 Franklin Street"],
    sourceName: "Makers Buffalo",
    sourceUrl: "https://example.com/venue",
    detailPath: "/b/makers-buffalo",
    image: null,
    markerImage: {
      src: "https://example.com/venue.png",
      alt: "Makers Buffalo logo",
      sourceUrl: "https://example.com/venue.png",
    },
    date: null,
    freshnessLabel: "Source checked",
    geometry: addressGeometry,
  },
  {
    id: "job:area",
    kind: "job",
    title: "Neighborhood maker",
    organization: "Area studio",
    summary: "A nearby role.",
    locationLabel: areaGeometry.label,
    facts: ["Allentown area"],
    sourceName: "Area studio",
    sourceUrl: "https://example.com/area-job",
    detailPath: "/jobs/area",
    image: null,
    markerImage: {
      src: "https://example.com/area.png",
      alt: "Area studio logo",
      sourceUrl: "https://example.com/area.png",
    },
    date: null,
    freshnessLabel: "Checked Aug 12",
    geometry: areaGeometry,
  },
];

function renderCanvas(
  overrides: Partial<React.ComponentProps<typeof PublicMapCanvas>> = {},
) {
  const props = {
    items,
    temporalFocus: null,
    selectedId: null,
    detailsOpen: false,
    hoveredId: null,
    onSelect: vi.fn(),
    onOpenDetails: vi.fn(),
    onClearSelection: vi.fn(),
    onHover: vi.fn(),
    onReady: vi.fn(),
    onUnavailable: vi.fn(),
    onViewportChange: vi.fn<(bounds: PublicMapBounds) => void>(),
    ...overrides,
  };
  return { ...render(<PublicMapCanvas {...props} />), props };
}

describe("PublicMapCanvas", () => {
  beforeEach(() => {
    maplibreMock.Map.instances.length = 0;
    maplibreMock.Marker.instances.length = 0;
    maplibreMock.Popup.instances.length = 0;
    maplibreMock.Map.shouldThrow = false;
    maplibreMock.Map.throwNeighborhood = false;
    maplibreMock.Map.projectOutside = false;
    // SAFETY: the capability probe only checks truthiness for the webgl2 context.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(
      {} as RenderingContext,
    );
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("initializes the map, publishes data, and keeps generated controls operable", async () => {
    const { props, rerender } = renderCanvas();
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }

    act(() => map.emit("style.load"));
    expect(props.onReady).toHaveBeenCalledOnce();
    expect(props.onViewportChange).toHaveBeenCalledWith({
      west: -79,
      south: 42.7,
      east: -78.6,
      north: 43.1,
    });
    expect(map.controls).toHaveLength(1);
    expect(map.sources.size).toBe(4);
    expect(map.layers.length).toBeGreaterThan(10);
    expect(map.setPaintProperty).toHaveBeenCalled();
    expect(map.setLayoutProperty).toHaveBeenCalledWith(
      "highway-shield",
      "visibility",
      "none",
    );

    const jobMarker = screen.getByRole("button", {
      name: "Civic designer on map",
    });
    const venueMarker = screen.getByRole("button", {
      name: "Makers Buffalo on map",
    });
    const areaMarker = screen.getByRole("button", {
      name: /Allentown area:.*Approximate area/,
    });
    expect(jobMarker).toHaveAttribute("tabindex", "0");
    expect(venueMarker).toHaveTextContent("469");
    expect(venueMarker.querySelector("img")).toHaveAttribute(
      "alt",
      "Makers Buffalo logo",
    );
    expect(areaMarker.querySelector("img")).toHaveAttribute(
      "alt",
      "Area studio logo",
    );
    expect(areaMarker).toHaveAttribute("data-close", "false");

    const mapLayerClick = vi.fn();
    jobMarker.parentElement?.addEventListener("click", mapLayerClick);
    fireEvent.click(jobMarker);
    expect(props.onSelect).toHaveBeenCalledWith("job:1");
    expect(mapLayerClick).not.toHaveBeenCalled();
    jobMarker.parentElement?.removeEventListener("click", mapLayerClick);
    fireEvent.focus(jobMarker);
    fireEvent.blur(jobMarker);
    expect(props.onHover).toHaveBeenNthCalledWith(1, "job:1");
    expect(props.onHover).toHaveBeenLastCalledWith(null);

    fireEvent.click(areaMarker);
    expect(props.onSelect).toHaveBeenCalledWith(
      expect.stringMatching(/^(event:1|job:area)$/),
    );
    fireEvent.mouseEnter(areaMarker);
    fireEvent.mouseLeave(areaMarker);
    expect(props.onHover).toHaveBeenLastCalledWith(null);

    act(() => {
      map.setZoom(14);
      map.emit("zoom");
    });
    expect(areaMarker).toHaveAttribute("data-close", "true");
    act(() => map.emit("moveend"));
    expect(props.onViewportChange).toHaveBeenCalledTimes(2);

    rerender(
      <PublicMapCanvas
        {...props}
        temporalFocus={{
          id: "job:1",
          state: "soon",
          label: "Tomorrow · in 2h",
          progress: 0.5,
        }}
        selectedId="job:1"
      />,
    );
    expect(jobMarker).toHaveAttribute("data-temporal-state", "soon");
    expect(jobMarker).toHaveAttribute(
      "aria-label",
      "Civic designer on map. Tomorrow · in 2h",
    );
    expect(screen.getByText("Civic designer")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "View jobs" }));
    expect(props.onOpenDetails).toHaveBeenCalledOnce();
    fireEvent.click(
      screen.getByRole("button", { name: "Clear map selection" }),
    );
    expect(props.onClearSelection).toHaveBeenCalledOnce();

    act(() => {
      map.emit("click:address-opportunities", {
        features: [{ properties: { id: "job:1" } }],
      });
      map.emit("mouseenter:address-opportunities", {
        lngLat: { lng: -78.8, lat: 42.8 },
        features: [
          {
            id: 7,
            properties: {
              id: "job:1",
              title: "Civic designer",
              locationLabel: "469 Franklin Street",
              count: 1,
            },
          },
        ],
      });
    });
    expect(props.onHover).toHaveBeenCalledWith("job:1");
    expect(
      screen.getByText("Civic designer - 469 Franklin Street"),
    ).toBeInTheDocument();
    act(() => map.emit("mouseleave:address-opportunities"));
    expect(map.getCanvas().style.cursor).toBe("");

    await act(async () => {
      map.emit("click:clusters", {
        lngLat: { lng: -78.8, lat: 42.8 },
        features: [{ properties: { cluster_id: 11 } }],
      });
      await Promise.resolve();
    });
    expect(map.easeTo).toHaveBeenCalledWith({
      center: { lng: -78.8, lat: 42.8 },
      zoom: 14.5,
      duration: 420,
    });
  });

  it("owns only one popup when selection precedes style loading", () => {
    const { props, rerender } = renderCanvas();
    const map = maplibreMock.Map.instances[0]!;
    rerender(<PublicMapCanvas {...props} selectedId="job:1" />);
    act(() => map.emit("style.load"));
    expect(screen.getAllByRole("button", { name: "View jobs" })).toHaveLength(
      1,
    );
    fireEvent.click(screen.getByRole("button", { name: "View jobs" }));
    expect(props.onOpenDetails).toHaveBeenCalledOnce();

    rerender(<PublicMapCanvas {...props} selectedId={null} />);
    expect(
      screen.queryByRole("button", { name: "View jobs" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Clear map selection" }),
    ).not.toBeInTheDocument();
  });

  it("reconciles filtered markers by stable identity without rebuilding retained controls", () => {
    const { props, rerender } = renderCanvas();
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("style.load"));

    const retainedElement = screen.getByRole("button", {
      name: "Civic designer on map",
    });
    const retainedMarker = maplibreMock.Marker.instances.find(
      (marker) => marker.element === retainedElement,
    );
    const markerCount = maplibreMock.Marker.instances.length;
    if (!retainedMarker) {
      throw new Error("Expected the retained marker instance");
    }

    rerender(<PublicMapCanvas {...props} items={[items[0]!, items[2]!]} />);

    expect(screen.getByRole("button", { name: "Civic designer on map" })).toBe(
      retainedElement,
    );
    expect(retainedMarker.remove).not.toHaveBeenCalled();
    expect(maplibreMock.Marker.instances).toHaveLength(markerCount);
    expect(
      screen.queryByRole("button", {
        name: /Allentown area:.*Approximate area/,
      }),
    ).not.toBeInTheDocument();
  });

  it("keeps the selection card out of the way while details are open and holds the camera through refilters", () => {
    const { props, rerender } = renderCanvas({
      selectedId: "job:1",
      detailsOpen: true,
    });
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("style.load"));
    expect(
      screen.queryByRole("button", { name: "View jobs" }),
    ).not.toBeInTheDocument();
    const focusCount = map.easeTo.mock.calls.length;

    rerender(<PublicMapCanvas {...props} items={[items[0]!, items[2]!]} />);
    expect(map.easeTo).toHaveBeenCalledTimes(focusCount);

    rerender(
      <PublicMapCanvas
        {...props}
        items={[items[0]!, items[2]!]}
        detailsOpen={false}
      />,
    );
    expect(map.easeTo).toHaveBeenCalledTimes(focusCount);
    expect(
      screen.getByRole("button", { name: "View jobs" }),
    ).toBeInTheDocument();
  });

  it("updates a retained area marker in place when its visible members change", () => {
    const { props, rerender } = renderCanvas();
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("style.load"));

    const retainedElement = screen.getByRole("button", {
      name: /Allentown area:.*Approximate area/,
    });
    const retainedMarker = maplibreMock.Marker.instances.find(
      (marker) => marker.element === retainedElement,
    );
    if (!retainedMarker) {
      throw new Error("Expected the retained area marker instance");
    }

    rerender(<PublicMapCanvas {...props} items={[items[1]!]} />);

    expect(
      screen.getByRole("button", {
        name: /Allentown area: 1 event.*Approximate area/,
      }),
    ).toBe(retainedElement);
    expect(retainedMarker.remove).not.toHaveBeenCalled();
  });

  it("reports unsupported WebGL and constructor failures without leaving a map behind", () => {
    const contextSpy = vi.spyOn(HTMLCanvasElement.prototype, "getContext");
    contextSpy.mockReturnValue(null);
    const unavailable = vi.fn();
    renderCanvas({ onUnavailable: unavailable });
    expect(unavailable).toHaveBeenCalledOnce();
    expect(maplibreMock.Map.instances).toHaveLength(0);

    // SAFETY: the capability probe only checks truthiness for the webgl2 context.
    contextSpy.mockReturnValue({} as RenderingContext);
    maplibreMock.Map.shouldThrow = true;
    renderCanvas({ onUnavailable: unavailable });
    expect(unavailable).toHaveBeenCalledTimes(2);
    expect(maplibreMock.Map.instances).toHaveLength(0);
  });

  it("falls back to the list when the map style never becomes ready", async () => {
    vi.useFakeTimers();
    const unavailable = vi.fn();
    const { props } = renderCanvas({ onUnavailable: unavailable });
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }

    await act(() => vi.advanceTimersByTime(9_999));
    expect(unavailable).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTime(1));
    expect(unavailable).toHaveBeenCalledOnce();

    act(() => map.emit("style.load"));
    expect(props.onReady).toHaveBeenCalledOnce();
  });

  it("uses narrow reduced-motion framing and resets temporal marker state", () => {
    vi.spyOn(window, "matchMedia").mockImplementation((query) => ({
      matches:
        query.includes("max-width") || query.includes("prefers-reduced-motion"),
      media: query,
      onchange: null,
      addListener: vi.fn(),
      removeListener: vi.fn(),
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      dispatchEvent: vi.fn(),
    }));
    const { rerender, props } = renderCanvas({ selectedId: "venue:1" });
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("style.load"));
    expect(map.options).toMatchObject({ zoom: 12.05, pitch: 28 });
    expect(map.easeTo).toHaveBeenCalledWith(
      expect.objectContaining({
        duration: 0,
        padding: { top: 48, right: 24, bottom: 96, left: 24 },
      }),
    );
    fireEvent.click(screen.getByRole("button", { name: "View place" }));
    expect(props.onOpenDetails).toHaveBeenCalledOnce();

    rerender(
      <PublicMapCanvas
        {...props}
        temporalFocus={{
          id: "job:1",
          state: "happening",
          label: "Now · 30m left",
          progress: 0.9,
        }}
        selectedId="venue:1"
      />,
    );
    const jobMarker = screen.getByRole("button", {
      name: "Civic designer on map. Now · 30m left",
    });
    expect(jobMarker).toHaveAttribute("data-temporal-state", "happening");
    rerender(
      <PublicMapCanvas {...props} selectedId={null} temporalFocus={null} />,
    );
    expect(
      screen.getByRole("button", { name: "Civic designer on map" }),
    ).not.toHaveAttribute("data-temporal-state");
  });

  it("preserves map availability when neighborhood geography fails and hides edge markers", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);
    maplibreMock.Map.throwNeighborhood = true;
    maplibreMock.Map.projectOutside = true;
    const { props } = renderCanvas();
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("style.load"));
    expect(warn).toHaveBeenCalledWith(
      "Buffalo neighborhood geography could not load",
      expect.any(Error),
    );
    expect(props.onReady).toHaveBeenCalledOnce();
    expect(
      screen.getByRole("button", { name: "Civic designer on map" }),
    ).toHaveAttribute("data-edge-hidden", "true");
    expect(
      screen.getByRole("button", { name: "Civic designer on map" }),
    ).toHaveAttribute("tabindex", "-1");
    expect(
      screen.getByRole("button", { name: /Allentown area:.*Approximate area/ }),
    ).toHaveAttribute("data-edge-hidden", "true");

    act(() => {
      map.emit("click:clusters", { features: [] });
      map.emit("click:address-opportunities", { features: [] });
      map.emit("mouseenter:clusters", { features: [] });
      map.emit("mouseenter:clusters", { features: [{}] });
      map.emit("mouseleave:clusters");
    });
    expect(props.onSelect).not.toHaveBeenCalled();
  });

  it("turns a pre-style map error into an unavailable state and cleans up listeners and markers", () => {
    const unavailable = vi.fn();
    const { unmount } = renderCanvas({ onUnavailable: unavailable });
    const map = maplibreMock.Map.instances[0];
    if (!map) {
      throw new Error("MapLibre was not initialized");
    }
    act(() => map.emit("error", { error: new Error("style failed") }));
    expect(unavailable).toHaveBeenCalledOnce();

    act(() => map.emit("style.load"));
    const markerRemovalsBeforeUnmount = maplibreMock.Marker.instances.map(
      (marker) => marker.remove,
    );
    unmount();
    expect(map.remove).toHaveBeenCalledOnce();
    for (const remove of markerRemovalsBeforeUnmount) {
      expect(remove).toHaveBeenCalled();
    }
  });

  it("releases the probe context and falls back if WebGL is lost after ready", () => {
    const loseContext = vi.fn();
    // SAFETY: the probe uses only getExtension to release this test context.
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
      getExtension: () => ({ loseContext }),
    } as WebGL2RenderingContext);
    const unavailable = vi.fn();
    const { container } = renderCanvas({ onUnavailable: unavailable });
    const map = maplibreMock.Map.instances[0]!;
    act(() => map.emit("style.load"));
    expect(loseContext).toHaveBeenCalledOnce();
    const event = new Event("webglcontextlost", {
      bubbles: true,
      cancelable: true,
    });
    act(() => {
      container.querySelector("div")?.dispatchEvent(event);
    });
    expect(event.defaultPrevented).toBe(true);
    expect(unavailable).toHaveBeenCalledOnce();
  });

  it("does not throw an unhandled rejection when a cluster disappears", async () => {
    renderCanvas();
    const map = maplibreMock.Map.instances[0]!;
    act(() => map.emit("style.load"));
    const source = map.getSource("buffalo-address-opportunities")!;
    map.easeTo.mockClear();
    source.getClusterExpansionZoom.mockRejectedValueOnce(
      new Error("cluster was replaced"),
    );
    act(() => {
      map.emit("click:clusters", {
        lngLat: { lng: -78.87, lat: 42.88 },
        features: [{ properties: { cluster_id: 11 } }],
      });
    });
    await Promise.resolve();
    expect(map.easeTo).not.toHaveBeenCalled();
  });
});
