"use client";

import type Matter from "matter-js";
import {
  Bodies,
  Body,
  Common,
  Engine,
  Events,
  Mouse,
  MouseConstraint,
  Query,
  Render,
  Runner,
  World,
} from "matter-js";
import decomp from "poly-decomp";
import {
  createContext,
  forwardRef,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useImperativeHandle,
  useRef,
} from "react";

import { cn } from "@/lib/utils";

type MatterBodyProps = {
  children: ReactNode;
  matterBodyOptions?: Matter.IBodyDefinition;
  isDraggable?: boolean;
  bodyType?: "rectangle" | "circle" | "svg";
  sampleLength?: number;
  x?: number | string;
  y?: number | string;
  angle?: number;
  className?: string;
};

type GravityProps = {
  children: ReactNode;
  debug?: boolean;
  gravity?: { x: number; y: number };
  resetOnResize?: boolean;
  grabCursor?: boolean;
  addTopWall?: boolean;
  autoStart?: boolean;
  className?: string;
};

type PhysicsBody = {
  element: HTMLElement;
  body: Matter.Body;
  props: MatterBodyProps;
};

type RegisteredBody = {
  element: HTMLElement;
  props: MatterBodyProps;
};

export type GravityRef = {
  start: () => void;
  stop: () => void;
  reset: () => void;
};

const DEFAULT_BODY_OPTIONS: Matter.IBodyDefinition = {
  density: 0.001,
  friction: 0.18,
  restitution: 0.24,
};

const GravityContext = createContext<{
  registerElement: (
    id: string,
    element: HTMLElement,
    props: MatterBodyProps,
  ) => void;
  unregisterElement: (id: string) => void;
} | null>(null);

function calculatePosition(
  value: number | string | undefined,
  containerSize: number,
) {
  if (typeof value === "string" && value.endsWith("%")) {
    return containerSize * (parseFloat(value) / 100);
  }

  if (typeof value === "number") {
    return value;
  }

  return containerSize / 2;
}

function pathToVertices(path: SVGPathElement, sampleLength: number) {
  const totalLength = path.getTotalLength();
  const points: Matter.Vector[] = [];

  for (let length = 0; length <= totalLength; length += sampleLength) {
    const point = path.getPointAtLength(length);
    const last = points.at(-1);

    if (!last || last.x !== point.x || last.y !== point.y) {
      points.push({ x: point.x, y: point.y });
    }
  }

  const finalPoint = path.getPointAtLength(totalLength);
  const last = points.at(-1);

  if (!last || last.x !== finalPoint.x || last.y !== finalPoint.y) {
    points.push({ x: finalPoint.x, y: finalPoint.y });
  }

  return points;
}

function applyElementTransform(element: HTMLElement, body: Matter.Body) {
  element.style.transform = `translate(${
    body.position.x - element.offsetWidth / 2
  }px, ${body.position.y - element.offsetHeight / 2}px) rotate(${
    body.angle * (180 / Math.PI)
  }deg)`;
}

export const MatterBody = ({
  children,
  className,
  matterBodyOptions = DEFAULT_BODY_OPTIONS,
  bodyType = "rectangle",
  isDraggable = true,
  sampleLength = 15,
  x,
  y,
  angle = 0,
}: MatterBodyProps) => {
  const elementRef = useRef<HTMLDivElement>(null);
  const idRef = useRef(Math.random().toString(36).slice(2));
  const context = useContext(GravityContext);

  useEffect(() => {
    if (!elementRef.current || !context) {
      return;
    }

    const id = idRef.current;

    context.registerElement(id, elementRef.current, {
      children,
      matterBodyOptions,
      bodyType,
      sampleLength,
      isDraggable,
      x,
      y,
      angle,
      className,
    });

    return () => context.unregisterElement(id);
  }, [
    angle,
    bodyType,
    children,
    className,
    context,
    isDraggable,
    matterBodyOptions,
    sampleLength,
    x,
    y,
  ]);

  return (
    <div
      ref={elementRef}
      className={cn("absolute left-0 top-0", className)}
      style={{ touchAction: "none", willChange: "transform" }}
    >
      {children}
    </div>
  );
};

export const Gravity = forwardRef<GravityRef, GravityProps>(
  (
    {
      children,
      debug = false,
      gravity = { x: 0, y: 1 },
      grabCursor = true,
      resetOnResize = true,
      addTopWall = true,
      autoStart = true,
      className,
    },
    ref,
  ) => {
    const canvas = useRef<HTMLDivElement>(null);
    const engine = useRef(Engine.create());
    const render = useRef<Render>();
    const runner = useRef<Runner>();
    const bodiesMap = useRef(new Map<string, PhysicsBody>());
    const registeredMap = useRef(new Map<string, RegisteredBody>());
    const frameId = useRef<number>();
    const mouseConstraint = useRef<Matter.MouseConstraint>();
    const mouseDown = useRef(false);
    const isRunning = useRef(false);

    const updateElements = useCallback(() => {
      bodiesMap.current.forEach(({ element, body }) => {
        applyElementTransform(element, body);
      });

      frameId.current = window.requestAnimationFrame(updateElements);
    }, []);

    const createBody = useCallback(
      (element: HTMLElement, props: MatterBodyProps) => {
        if (!canvas.current) {
          return null;
        }

        const canvasRect = canvas.current.getBoundingClientRect();
        const width = element.offsetWidth;
        const height = element.offsetHeight;
        const x = calculatePosition(props.x, canvasRect.width);
        const y = calculatePosition(props.y, canvasRect.height);
        const angle = ((props.angle ?? 0) * Math.PI) / 180;
        const renderOptions = {
          fillStyle: debug ? "hsl(var(--foreground-secondary))" : "transparent",
          strokeStyle: debug ? "hsl(var(--foreground))" : "transparent",
          lineWidth: debug ? 2 : 0,
        };
        const { chamfer, ...matterBodyOptions } = props.matterBodyOptions ?? {};
        const bodyOptions = {
          ...DEFAULT_BODY_OPTIONS,
          ...(matterBodyOptions as Omit<Matter.IBodyDefinition, "chamfer">),
          ...(chamfer ? { chamfer } : {}),
          angle,
          render: renderOptions,
        } as Matter.IChamferableBodyDefinition;

        if (props.bodyType === "circle") {
          return Bodies.circle(x, y, Math.max(width, height) / 2, bodyOptions);
        }

        if (props.bodyType === "svg") {
          const vertexSets = Array.from(
            element.querySelectorAll<SVGPathElement>("path"),
          )
            .map((path) => pathToVertices(path, props.sampleLength ?? 15))
            .filter((points) => points.length >= 3);

          if (vertexSets.length > 0) {
            return Bodies.fromVertices(x, y, vertexSets, bodyOptions, true);
          }
        }

        return Bodies.rectangle(x, y, width, height, bodyOptions);
      },
      [debug],
    );

    const registerElement = useCallback(
      (id: string, element: HTMLElement, props: MatterBodyProps) => {
        registeredMap.current.set(id, { element, props });

        if (!render.current) {
          return;
        }

        const existing = bodiesMap.current.get(id);
        if (existing) {
          World.remove(engine.current.world, existing.body);
        }

        const body = createBody(element, props);

        if (!body) {
          return;
        }

        World.add(engine.current.world, body);
        bodiesMap.current.set(id, { element, body, props });
        applyElementTransform(element, body);
      },
      [createBody],
    );

    const unregisterElement = useCallback((id: string) => {
      registeredMap.current.delete(id);

      const entry = bodiesMap.current.get(id);
      if (!entry) {
        return;
      }

      World.remove(engine.current.world, entry.body);
      bodiesMap.current.delete(id);
    }, []);

    const addRegisteredBodies = useCallback(() => {
      registeredMap.current.forEach(({ element, props }, id) => {
        const body = createBody(element, props);

        if (!body) {
          return;
        }

        World.add(engine.current.world, body);
        bodiesMap.current.set(id, { element, body, props });
        applyElementTransform(element, body);
      });
    }, [createBody]);

    const stopEngine = useCallback(() => {
      if (runner.current) {
        Runner.stop(runner.current);
      }

      if (render.current) {
        Render.stop(render.current);
      }

      if (frameId.current) {
        window.cancelAnimationFrame(frameId.current);
      }

      isRunning.current = false;
    }, []);

    const startEngine = useCallback(() => {
      if (!runner.current || !render.current || isRunning.current) {
        return;
      }

      Runner.run(runner.current, engine.current);
      Render.run(render.current);
      frameId.current = window.requestAnimationFrame(updateElements);
      isRunning.current = true;
    }, [updateElements]);

    const clearRenderer = useCallback(() => {
      stopEngine();

      if (mouseConstraint.current) {
        World.remove(engine.current.world, mouseConstraint.current);
        mouseConstraint.current = undefined;
      }

      if (render.current) {
        Mouse.clearSourceEvents(render.current.mouse);
        render.current.canvas.remove();
        render.current = undefined;
      }

      World.clear(engine.current.world, false);
      Engine.clear(engine.current);
      bodiesMap.current.clear();
    }, [stopEngine]);

    const initializeRenderer = useCallback(() => {
      if (!canvas.current) {
        return;
      }

      const width = canvas.current.offsetWidth;
      const height = canvas.current.offsetHeight;

      if (width <= 0 || height <= 0) {
        return;
      }

      Common.setDecomp(decomp);
      engine.current.gravity.x = gravity.x;
      engine.current.gravity.y = gravity.y;

      render.current = Render.create({
        element: canvas.current,
        engine: engine.current,
        options: {
          width,
          height,
          wireframes: false,
          background: "transparent",
        },
      });

      const mouse = Mouse.create(render.current.canvas);
      mouseConstraint.current = MouseConstraint.create(engine.current, {
        mouse,
        constraint: {
          stiffness: 0.2,
          render: { visible: debug },
        },
      });

      const wallOptions = {
        isStatic: true,
        friction: 1,
        render: { visible: debug },
      };
      const walls = [
        Bodies.rectangle(width / 2, height + 12, width, 24, wallOptions),
        Bodies.rectangle(width + 12, height / 2, 24, height, wallOptions),
        Bodies.rectangle(-12, height / 2, 24, height, wallOptions),
      ];

      if (addTopWall) {
        walls.push(Bodies.rectangle(width / 2, -12, width, 24, wallOptions));
      }

      const touchingMouse = () => {
        const position = mouseConstraint.current?.mouse.position ?? {
          x: 0,
          y: 0,
        };
        const draggableBodies = Array.from(bodiesMap.current.values())
          .filter(({ props }) => props.isDraggable !== false)
          .map(({ body }) => body);

        return Query.point(draggableBodies, position).length > 0;
      };

      const updateCursor = () => {
        if (!canvas.current || !grabCursor) {
          return;
        }

        if (touchingMouse()) {
          canvas.current.style.cursor = mouseDown.current ? "grabbing" : "grab";
          return;
        }

        canvas.current.style.cursor = "default";
      };

      Events.on(engine.current, "beforeUpdate", updateCursor);
      canvas.current.addEventListener("mousedown", () => {
        mouseDown.current = true;
        updateCursor();
      });
      window.addEventListener("mouseup", () => {
        mouseDown.current = false;
        updateCursor();
      });

      World.add(engine.current.world, [mouseConstraint.current, ...walls]);
      render.current.mouse = mouse;
      runner.current = Runner.create();
      addRegisteredBodies();

      if (autoStart) {
        startEngine();
      }
    }, [
      addRegisteredBodies,
      addTopWall,
      autoStart,
      debug,
      grabCursor,
      gravity.x,
      gravity.y,
      startEngine,
    ]);

    const reset = useCallback(() => {
      bodiesMap.current.forEach(({ element, body, props }) => {
        const canvasRect = canvas.current?.getBoundingClientRect();

        if (!canvasRect) {
          return;
        }

        Body.setPosition(body, {
          x: calculatePosition(props.x, canvasRect.width),
          y: calculatePosition(props.y, canvasRect.height),
        });
        Body.setAngle(body, ((props.angle ?? 0) * Math.PI) / 180);
        Body.setVelocity(body, { x: 0, y: 0 });
        Body.setAngularVelocity(body, 0);
        applyElementTransform(element, body);
      });
    }, []);

    useImperativeHandle(
      ref,
      () => ({
        start: startEngine,
        stop: stopEngine,
        reset,
      }),
      [reset, startEngine, stopEngine],
    );

    useEffect(() => {
      initializeRenderer();

      return clearRenderer;
    }, [clearRenderer, initializeRenderer]);

    useEffect(() => {
      if (!canvas.current || !resetOnResize) {
        return;
      }

      const observer = new ResizeObserver(() => {
        clearRenderer();
        initializeRenderer();
      });

      observer.observe(canvas.current);

      return () => observer.disconnect();
    }, [clearRenderer, initializeRenderer, resetOnResize]);

    return (
      <GravityContext.Provider value={{ registerElement, unregisterElement }}>
        <div
          ref={canvas}
          className={cn("absolute inset-0 overflow-hidden", className)}
        >
          {children}
        </div>
      </GravityContext.Provider>
    );
  },
);

Gravity.displayName = "Gravity";
