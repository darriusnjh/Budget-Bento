"use client"
import { useState } from "react"
import {
  ArrowLeftRight,
  BookOpen,
  CheckCircle2,
  CircleHelp,
  Compass,
  HandCoins,
  Landmark,
  MapPin,
  NotebookPen,
  Plane,
  Play,
  ReceiptText,
  Ticket,
  UsersRound,
  Utensils,
  Wallet,
} from "lucide-react"
import { Modal } from "./ui"

export function HelpLink() {
  return (
    <a className="helpLink" href="/help" target="_blank" rel="noopener" title="Open Help in a new tab">
      <CircleHelp size={18} aria-hidden />
      Help
    </a>
  )
}

const steps = [
  {
    title: "Start with a trip",
    preview: [
      [Plane, "Example trip", "Singapore"],
      [Wallet, "My budget", "S$200"],
      [UsersRound, "Travellers", "3 people"],
    ],
    body: (
      <>
        Choose a spending currency and set your private budget in SGD. Have a link? Select <b>Join a trip</b>.
        If you’re organising, open <b>Travellers</b> to invite friends.
      </>
    ),
  },
  {
    title: "Plan stops and outings",
    preview: [
      [Compass, "Example trip", "Singapore"],
      [MapPin, "Stop", "Sentosa"],
      [Ticket, "Outing", "Cable car"],
    ],
    body: (
      <>
        Open <b>Itinerary</b> in the sidebar or under <b>More</b> on your phone. Choose <b>Add stop</b>, then{" "}
        <b>Add outing</b> inside it. Use <b>Expeditions</b> to group trips under one budget.
      </>
    ),
  },
  {
    title: "Split a bill",
    preview: [
      [Utensils, "Dinner", "S$60"],
      [HandCoins, "Paid by", "You"],
      [UsersRound, "Split between", "3 people"],
    ],
    body: (
      <>
        Choose <b>Add expense</b> or tap <b>+</b> on your phone. Enter the total, set <b>Paid by</b> and
        select names under <b>Split between</b>. Only those involved can see the bill.
      </>
    ),
  },
  {
    title: "See what you’ve spent",
    preview: [
      [ReceiptText, "Your share", "S$20"],
      [Wallet, "Budget left", "S$180"],
      [ArrowLeftRight, "You’re owed", "S$40"],
    ],
    body: (
      <>
        If you pay for a S$60 dinner and split it three ways, only S$20 comes out of your budget. Check{" "}
        <b>Overview</b> for what’s left and <b>Reports</b> for spending by category.
      </>
    ),
  },
  {
    title: "Settle up with friends",
    preview: [
      [Landmark, "Sender", "Pay"],
      [NotebookPen, "Sender", "Record"],
      [CheckCircle2, "Recipient", "Confirm"],
    ],
    body: (
      <>
        Open <b>Settle up</b> to see who pays whom. Send money outside the app, then choose{" "}
        <b>Record payment</b>. The recipient confirms it. Repayments won’t count as new spending.
      </>
    ),
  },
] as const

export function QuickTour({
  close,
  joined = false,
  replay = false,
}: {
  close: () => void
  joined?: boolean
  replay?: boolean
}) {
  const [index, setIndex] = useState(0)
  const step = steps[index]
  const last = index === steps.length - 1
  return (
    <Modal title="Quick tour" close={close} busy={false} error="">
      <div className="tour">
        <div aria-live="polite" aria-atomic="true">
          <div className="tourProgress">
            <small>
              Step {index + 1} of {steps.length}
            </small>
            {steps.map((s, i) => (
              <span key={s.title} className={i <= index ? "filled" : ""} />
            ))}
          </div>
          <h3>{joined && !index ? "Find your trip budget" : step.title}</h3>
          <p>
            {joined && !index ? (
              <>
                Your trip is ready. Open <b>Overview</b> and choose <b>My trip budget</b> to change your
                private SGD limit. Use <b>Switch trip</b> to move between trips.
              </>
            ) : (
              step.body
            )}
          </p>
          <div className="tourPreview" role="group" aria-label="Example">
            {step.preview.map(([Icon, label, value]) => (
              <div key={value}>
                <Icon size={21} aria-hidden />
                <small>{label}</small>
                <b>{value}</b>
              </div>
            ))}
          </div>
        </div>
        <div className="tourActions">
          {!last && (
            <button className="text" onClick={close}>
              Skip
            </button>
          )}
          {index > 0 && (
            <button className="outline" onClick={() => setIndex(index - 1)}>
              Back
            </button>
          )}
          <button className="primary" onClick={last ? close : () => setIndex(index + 1)}>
            {last ? (replay ? "Done" : "Get started") : "Next"}
          </button>
        </div>
        {!replay && (
          <a className="text" href="/help" target="_blank" rel="noopener" title="Opens in a new tab">
            <BookOpen size={16} aria-hidden />
            Read the full guide
          </a>
        )}
      </div>
    </Modal>
  )
}

export function ReplayTour() {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button className="primary" onClick={() => setOpen(true)}>
        <Play size={17} aria-hidden />
        Replay quick tour
      </button>
      {open && <QuickTour close={() => setOpen(false)} replay />}
    </>
  )
}
