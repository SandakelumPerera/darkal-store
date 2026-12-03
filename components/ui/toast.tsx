"use client"

import * as React from "react"
import { Toast as ToastPrimitive } from "@base-ui/react/toast"
import { cn } from "cn"

import { Button } from "@/components/ui/button"
import { Notification, notificationCloseClassName } from "@/components/ui/notification"
import { XIcon } from "lucide-react"

const toast = ToastPrimitive.createToastManager()
const cartToast = ToastPrimitive.createToastManager()

type ToastPosition = "top-left" | "top-center" | "top-right" | "bottom-left" | "bottom-center" | "bottom-right"
type ToasterProps = ToastPrimitive.Provider.Props & { position?: ToastPosition; closeLabel?: string }
type ToastViewportProps = ToastPrimitive.Viewport.Props & { position?: ToastPosition }

const ToastPositionContext = React.createContext<ToastPosition>("top-right")
const viewportPositions: Record<ToastPosition, string> = {
  "top-left": "top-[max(1rem,env(safe-area-inset-top))] left-4",
  "top-center": "top-[max(1rem,env(safe-area-inset-top))] left-1/2 -translate-x-1/2",
  "top-right": "top-[max(1rem,env(safe-area-inset-top))] right-4",
  "bottom-left": "bottom-[max(1rem,env(safe-area-inset-bottom))] left-4",
  "bottom-center": "bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 -translate-x-1/2",
  "bottom-right": "bottom-[max(1rem,env(safe-area-inset-bottom))] right-4",
}

function ToastProvider({ ...props }: ToastPrimitive.Provider.Props) {
  return <ToastPrimitive.Provider {...props} />
}

function ToastPortal({ ...props }: ToastPrimitive.Portal.Props) {
  return <ToastPrimitive.Portal data-slot="toast-portal" {...props} />
}

function ToastViewport({ className, position = "top-right", ...props }: ToastViewportProps) {
  return (
    <ToastPositionContext.Provider value={position}>
      <ToastPrimitive.Viewport
        data-slot="toast-viewport"
        data-position={position}
        className={cn(
          "pointer-events-none fixed z-100 w-[calc(100%_-_2rem)] max-w-96 outline-none",
          viewportPositions[position],
          className
        )}
        {...props}
      />
    </ToastPositionContext.Provider>
  )
}

function Toast({ className, swipeDirection, ...props }: ToastPrimitive.Root.Props) {
  const position = React.useContext(ToastPositionContext)
  const top = position.startsWith("top")
  return (
    <ToastPrimitive.Root
      data-slot="toast"
      swipeDirection={swipeDirection ?? [top ? "up" : "down", position.endsWith("left") ? "left" : "right"]}
      className={cn(
        "group/toast pointer-events-auto absolute inset-x-0 z-[calc(1000-var(--toast-index))] w-full rounded-lg outline-none select-none focus-visible:ring-2 focus-visible:ring-ring",
        "[--gap:0.75rem] [--offset-y:calc((var(--toast-offset-y)+var(--toast-index)*var(--gap))*var(--stack-direction))]",
        top ? "top-0 [--stack-direction:1] [--entry-y:-1rem]" : "bottom-0 [--stack-direction:-1] [--entry-y:1rem]",
        "[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--offset-y)+var(--toast-swipe-movement-y)))]",
        "transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none",
        "data-limited:pointer-events-none data-limited:opacity-0 data-starting-style:opacity-0 data-ending-style:opacity-0",
        "data-starting-style:[transform:translateY(calc(var(--offset-y)+var(--entry-y)))]",
        "data-ending-style:[transform:translateX(var(--toast-swipe-movement-x))_translateY(calc(var(--offset-y)+var(--entry-y)+var(--toast-swipe-movement-y)))]",
        className
      )}
      {...props}
    />
  )
}

function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        "w-full",
        className
      )}
      {...props}
    />
  )
}

function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn("text-base font-medium leading-6", className)}
      {...props}
    />
  )
}

function ToastDescription({
  className,
  ...props
}: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn("text-sm leading-6", className)}
      {...props}
    />
  )
}

function ToastAction({
  className,
  render = <Button variant="outline" size="sm" />,
  ...props
}: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={render}
      className={cn("shrink-0", className)}
      {...props}
    />
  )
}

function ToastClose({
  className,
  children,
  render = <button type="button" />,
  ...props
}: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      data-slot="toast-close"
      aria-label="Close notification"
      render={render}
      className={cn(
        notificationCloseClassName,
        className
      )}
      {...props}
    >
      {children ?? (
        <XIcon aria-hidden="true" />
      )}
    </ToastPrimitive.Close>
  )
}

function ToastList({ closeLabel }: { closeLabel: string }) {
  const { toasts } = ToastPrimitive.useToastManager()

  return toasts.map((toastItem) => (
    <Toast key={toastItem.id} toast={toastItem}>
      <ToastContent>
        <Notification
          type={toastItem.type}
          title={<ToastTitle />}
          description={toastItem.description != null ? <ToastDescription /> : undefined}
          action={toastItem.actionProps ? <ToastAction /> : undefined}
          closeButton={<ToastClose aria-label={closeLabel} />}
        />
      </ToastContent>
    </Toast>
  ))
}

function Toaster({
  children,
  toastManager = toast,
  position = "top-right",
  closeLabel = "Close notification",
  ...props
}: ToasterProps) {
  return (
    <ToastProvider toastManager={toastManager} {...props}>
      {children}
      <ToastPortal>
        <ToastViewport position={position}>
          <ToastList closeLabel={closeLabel} />
        </ToastViewport>
      </ToastPortal>
    </ToastProvider>
  )
}

const createToastManager = ToastPrimitive.createToastManager
const useToastManager = ToastPrimitive.useToastManager

export {
  Toaster,
  Toast,
  ToastAction,
  ToastClose,
  ToastContent,
  ToastDescription,
  ToastPortal,
  ToastProvider,
  ToastTitle,
  ToastViewport,
  createToastManager,
  toast,
  cartToast,
  useToastManager,
}

export type { ToasterProps, ToastPosition, ToastViewportProps }
