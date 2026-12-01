"use client"

import { useMemo, useRef, useState, useSyncExternalStore } from "react"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useAuth } from "@/auth/useAuth"
import { ArrowLeft, Dices } from "lucide-react"
import { useBadgeNotifier } from "@/components/BadgeNotifier"
import { RequestFeedback } from "@/components/RequestFeedback"
import { Button } from "@/components/Button"
import { Card } from "@/components/Card"
import { historyKeys } from "@/lib/history"
import { ApiError } from "@/lib/api"
import { useProfile } from "@/lib/useProfile"
import { dateInTimezone } from "@/lib/profile"
import { sharedHabitHref, sharedInviteUrl } from "@/lib/paths"
import { createSharedHabit, defaultJoinBy, defaultSharedStart, previewSharedInvite, sharedHabitKeys, SHARED_MEMBER_LIMITS, type SharedHabit } from "@/lib/sharedHabits"
import {
  buildCreateHabitPayload,
  createHabit,
  HABIT_LIMITS,
  habitKeys,
  parseWholeNumber,
  type IntervalUnit,
} from "@/lib/habits"
import {
  computeEndDate,
  durationPhrase,
  formatDate,
  goalSentence,
  todayISO,
} from "@/lib/goal"
import {
  DEFAULT_PLANT_TYPE,
  PLANT_TYPES,
  plantTypeById,
  type PlantTypeId,
} from "@/pottedPlant/plants/plantTypes"

type Step = "edit" | "confirm" | "invite"
type Errors = Partial<Record<string, string>>

const INTERVAL_UNITS: { value: IntervalUnit; label: string }[] = [
  { value: "day", label: "days" },
  { value: "week", label: "weeks" },
  { value: "month", label: "months" },
]

// todayISO never changes in a way React needs to subscribe to.
function subscribeNever() {
  return () => {}
}

export default function CreateHabit() {
  const router = useRouter()
  const queryClient = useQueryClient()
  const badges = useBadgeNotifier()
  const { user } = useAuth()
  const profile = useProfile()

  const [withFriends, setWithFriends] = useState(false)
  const [joinBy, setJoinBy] = useState<string | null>(null)
  const [maxMembers, setMaxMembers] = useState("2")
  const [createdShared, setCreatedShared] = useState<SharedHabit | null>(null)
  const [inviteUrl, setInviteUrl] = useState("")
  const [copyStatus, setCopyStatus] = useState("")

  const [name, setName] = useState("")
  const [description, setDescription] = useState("")
  const [targetCount, setTargetCount] = useState("1")
  const [intervalCount, setIntervalCount] = useState("1")
  const [intervalUnit, setIntervalUnit] = useState<IntervalUnit>("week")
  const [numPeriods, setNumPeriods] = useState("")
  // null means use the default for the selected habit type.
  const [startDate, setStartDate] = useState<string | null>(null)
  const [plantType, setPlantType] = useState<PlantTypeId>(DEFAULT_PLANT_TYPE)
  const [seed, setSeed] = useState(randomSeed)

  const [step, setStep] = useState<Step>("edit")
  const [errors, setErrors] = useState<Errors>({})
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState("")
  // Set synchronously, so two clicks in the same tick cannot both submit.
  const submittingRef = useRef(false)

  // The browser's date, or "" on the server and while hydrating, so the server
  // and client markup match.
  const browserToday = useSyncExternalStore(subscribeNever, todayISO, () => "")
  const today = withFriends ? profile.data?.today ?? "" : browserToday
  const effectiveStart = startDate ?? (withFriends ? defaultSharedStart(today) : today)
  const effectiveJoinBy = joinBy ?? defaultJoinBy(effectiveStart, today)
  // Recheck the saved invite against the server before offering a link. A
  // previously valid preview can become stale while this screen is open.
  const ownerToday = profile.data ? dateInTimezone(profile.data.timezone ?? null) : ""
  const inviteEndedLocally = !!createdShared && !!ownerToday &&
    (createdShared.start_date <= ownerToday || createdShared.join_by < ownerToday)
  const invitePreview = useQuery({
    queryKey: ["created-shared-invite", user?.id, createdShared?.id, createdShared?.join_code],
    queryFn: () => previewSharedInvite(createdShared!.join_code!),
    enabled: step === "invite" && !!createdShared?.join_code && !!ownerToday && !inviteEndedLocally,
    retry: false,
    refetchInterval: 30_000,
    refetchIntervalInBackground: true,
    staleTime: 0,
  })
  const inviteError = invitePreview.error
  const inviteUnavailable = inviteError instanceof ApiError &&
    (inviteError.status === 404 ||
      (inviteError.status === 400 && inviteError.code === "shared_habit_join_ended") ||
      (inviteError.status === 409 && inviteError.code === "shared_habit_full"))
  const inviteAvailable = !inviteEndedLocally &&
    !invitePreview.isError && !!invitePreview.data && invitePreview.data.places_left > 0

  // Only a date other than today is sent. Otherwise the backend picks today in
  // the profile timezone, which can differ from the browser's date.
  const chosenStartDate =
    effectiveStart && effectiveStart !== today ? effectiveStart : undefined

  // Parsed numbers, used for the live preview. NaN when the field is not a
  // whole number.
  const nums = {
    targetCount: parseWholeNumber(targetCount),
    intervalCount: parseWholeNumber(intervalCount),
    numPeriods: parseWholeNumber(numPeriods),
  }

  const previewReady =
    Number.isInteger(nums.targetCount) &&
    Number.isInteger(nums.intervalCount) &&
    Number.isInteger(nums.numPeriods) &&
    nums.numPeriods > 0

  const sentence = useMemo(() => {
    if (!previewReady) return ""
    return goalSentence({
      name,
      targetCount: nums.targetCount,
      intervalCount: nums.intervalCount,
      intervalUnit,
      numPeriods: nums.numPeriods,
    })
  }, [
    previewReady,
    name,
    nums.targetCount,
    nums.intervalCount,
    nums.numPeriods,
    intervalUnit,
  ])

  const previewStart = chosenStartDate ?? today
  const endDate =
    previewReady && previewStart
      ? computeEndDate(
          previewStart,
          intervalUnit,
          nums.intervalCount,
          nums.numPeriods,
        )
      : ""

  const selected = plantTypeById(plantType)

  function validate(): Errors {
    const next: Errors = {}
    const trimmed = name.trim()

    if (trimmed.length < HABIT_LIMITS.name.min) {
      next.name = "Name is required."
    } else if (trimmed.length > HABIT_LIMITS.name.max) {
      next.name = `Keep the name under ${HABIT_LIMITS.name.max} characters.`
    }

    if (description.length > HABIT_LIMITS.description.max) {
      next.description = `Keep the description under ${HABIT_LIMITS.description.max} characters.`
    }

    if (!inRange(nums.targetCount, HABIT_LIMITS.targetCount)) {
      next.targetCount = `Enter a number from ${HABIT_LIMITS.targetCount.min} to ${HABIT_LIMITS.targetCount.max}.`
    }

    if (!inRange(nums.intervalCount, HABIT_LIMITS.intervalCount)) {
      next.intervalCount = `Enter a number from ${HABIT_LIMITS.intervalCount.min} to ${HABIT_LIMITS.intervalCount.max}.`
    }

    if (numPeriods.trim() === "") {
      next.numPeriods = "Number of periods is required."
    } else if (!inRange(nums.numPeriods, HABIT_LIMITS.numPeriods)) {
      next.numPeriods = `Enter a number from ${HABIT_LIMITS.numPeriods.min} to ${HABIT_LIMITS.numPeriods.max}.`
    }

    if (startDate === "") {
      next.startDate = "Start date is required."
    } else if (startDate !== null && today && startDate < today) {
      next.startDate = "Start date can't be in the past."
    }

    if (withFriends) {
      if (!today) next.startDate = "Wait for your profile to load, then try again."
      if (!effectiveJoinBy) {
        next.joinBy = "Join by date is required."
      } else if (effectiveJoinBy < today || effectiveJoinBy > effectiveStart) {
        next.joinBy = "Join by must be between today and the start date."
      }
      if (!inRange(parseWholeNumber(maxMembers), SHARED_MEMBER_LIMITS)) {
        next.maxMembers = "Enter a whole number from 2 to 50."
      }
    }

    return next
  }

  function handleReview(event: React.FormEvent) {
    event.preventDefault()
    if (submittingRef.current) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length === 0) {
      setSubmitError("")
      setStep("confirm")
    }
  }

  async function handleCreate() {
    if (submittingRef.current) return
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) {
      setStep("edit")
      return
    }
    submittingRef.current = true
    setSubmitting(true)
    setSubmitError("")
    try {
      const payload = buildCreateHabitPayload({
        name,
        description,
        plantType,
        targetCount: nums.targetCount,
        intervalCount: nums.intervalCount,
        intervalUnit,
        numPeriods: nums.numPeriods,
        startDate: withFriends ? effectiveStart : chosenStartDate,
      })
      if (withFriends) {
        const saved = await createSharedHabit({
          ...payload,
          join_by: effectiveJoinBy,
          max_members: parseWholeNumber(maxMembers),
        })
        if (user) void queryClient.invalidateQueries({ queryKey: historyKeys.all(user.id) })
        setCreatedShared(saved)
        if (user) void queryClient.invalidateQueries({ queryKey: sharedHabitKeys.all(user.id) })
        setInviteUrl(saved.join_code ? sharedInviteUrl(window.location.origin, saved.join_code) : "")
        setStep("invite")
        setSubmitting(false)
        return
      }
      const created = await createHabit(payload)
      // The notifier lives in the signed-in layout, so it keeps showing on the next page.
      badges.push(created.new_badges)
      // Refresh every cached page so the new habit appears on return.
      if (user) {
        await queryClient.invalidateQueries({ queryKey: habitKeys.all(user.id) })
      }
      // Stay in the submitting state: the page is being replaced.
      router.replace("/")
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        // Signed out or token expired. Same redirect as ProtectedRoute.
        router.replace("/login")
        return
      }
      const message =
        err instanceof ApiError
          ? err.message
          : "Couldn't save the habit. Try again."
      setSubmitError(message)
      setStep("edit")
      submittingRef.current = false
      setSubmitting(false)
    }
  }

  async function copyInvite() {
    try {
      await navigator.clipboard.writeText(inviteUrl)
      setCopyStatus("Invite link copied.")
    } catch {
      setCopyStatus("Couldn't copy automatically. Select and copy the invite link above.")
    }
  }

  return (
    <main className="create-page">
      <header className="habit-head page-header">
        <Link href="/" className="habit-head__back"><ArrowLeft size={18} aria-hidden="true" />Garden</Link>
        <div><h1 className="habit-head__name">Create a habit</h1>
          <p className="create-page__intro">Choose a plant, set a rhythm, and give it room to grow.</p></div>
      </header>

      {step === "edit" ? (
        <form className="form" onSubmit={handleReview} noValidate>
          <fieldset disabled={submitting} className="create-edit-fields">
          <div className="create-grid">
          <aside className="create-grid__plant habit-card" aria-labelledby="habit-plant-label">
            <div className="field">
              <span className="field__label" id="habit-plant-label">
                Plant
              </span>
              <div
                className="plant-picker"
                role="group"
                aria-labelledby="habit-plant-label"
              >
                {PLANT_TYPES.map((plant) => (
                  <Button
                    key={plant.id}
                    variant={plant.id === plantType ? "primary" : "secondary"}
                    size="sm"
                    aria-pressed={plant.id === plantType}
                    aria-label={`${plant.label}. ${plant.blurb}`}
                    onClick={() => setPlantType(plant.id)}
                  >
                    {plant.label}
                  </Button>
                ))}
              </div>
            </div>

            {selected && (
              <div className="plant-hero">
                <div className="plant-hero__art">
                  <selected.Preview seed={seed} stage={1} wilt={0} />
                </div>
              </div>
            )}
            <div className="plant-generate">
              <Button
                variant="ghost"
                size="sm"
                icon={Dices}
                onClick={() => setSeed(randomSeed())}
              >
                Preview another shape
              </Button>
            </div>
            <p className="field__hint">A healthy sprout to start with. Your garden uses this plant type, with its own shape and pot.</p>
          {sentence && (
            <Card variant="muted">
              <p className="goal-preview">{sentence}</p>
              {endDate && (
                <p className="goal-preview__dates">
                  Ends {formatDate(endDate)}.
                </p>
              )}
            </Card>
          )}

          </aside>
          <div className="create-grid__fields">
          <section className="habit-card stack-lg" aria-labelledby="habit-about-heading">
            <h2 id="habit-about-heading" className="create-step"><span>1</span> Name your habit</h2>
          <div className="field">
            <label className="field__label" htmlFor="habit-name">
              Name
            </label>
            <input
              id="habit-name"
              className="input"
              value={name}
              maxLength={HABIT_LIMITS.name.max}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={Boolean(errors.name)}
              aria-describedby={errors.name ? "habit-name-error" : undefined}
              placeholder="Go to the gym"
            />
            {errors.name && (
              <p className="field__error" id="habit-name-error">
                {errors.name}
              </p>
            )}
          </div>

          <div className="field">
            <label className="field__label" htmlFor="habit-description">
              Description <span className="field__optional">(optional)</span>
            </label>
            <textarea
              id="habit-description"
              className="textarea"
              rows={3}
              value={description}
              maxLength={HABIT_LIMITS.description.max}
              onChange={(e) => setDescription(e.target.value)}
              aria-invalid={Boolean(errors.description)}
              aria-describedby={
                errors.description ? "habit-description-error" : undefined
              }
            />
            {errors.description && (
              <p className="field__error" id="habit-description-error">
                {errors.description}
              </p>
            )}
          </div>

          </section>
          <section className="habit-card stack-lg" aria-labelledby="habit-rhythm-heading">
            <h2 id="habit-rhythm-heading" className="create-step"><span>2</span> Set your rhythm</h2>
          <div className="field">
            <label className="field__label" htmlFor="habit-target">
              Target per period
            </label>
            <input
              id="habit-target"
              className="input"
              type="number"
              inputMode="numeric"
              min={HABIT_LIMITS.targetCount.min}
              max={HABIT_LIMITS.targetCount.max}
              value={targetCount}
              onChange={(e) => setTargetCount(e.target.value)}
              aria-invalid={Boolean(errors.targetCount)}
              aria-describedby={
                errors.targetCount ? "habit-target-error" : undefined
              }
            />
            {errors.targetCount && (
              <p className="field__error" id="habit-target-error">
                {errors.targetCount}
              </p>
            )}
          </div>

          <div className="field">
            <span className="field__label" id="habit-period-label">
              Every
            </span>
            <div
              className="period-group"
              role="group"
              aria-labelledby="habit-period-label"
            >
              <input
                id="habit-interval"
                className="input period-group__count"
                type="number"
                inputMode="numeric"
                aria-label="Interval count"
                min={HABIT_LIMITS.intervalCount.min}
                max={HABIT_LIMITS.intervalCount.max}
                value={intervalCount}
                onChange={(e) => setIntervalCount(e.target.value)}
                aria-invalid={Boolean(errors.intervalCount)}
                aria-describedby={
                  errors.intervalCount ? "habit-interval-error" : undefined
                }
              />
              <select
                id="habit-unit"
                className="select"
                aria-label="Interval unit"
                value={intervalUnit}
                onChange={(e) =>
                  setIntervalUnit(e.target.value as IntervalUnit)
                }
              >
                {INTERVAL_UNITS.map((u) => (
                  <option key={u.value} value={u.value}>
                    {u.label}
                  </option>
                ))}
              </select>
            </div>
            {errors.intervalCount && (
              <p className="field__error" id="habit-interval-error">
                {errors.intervalCount}
              </p>
            )}
          </div>

          <div className="field-row">
            <div className="field">
              <label className="field__label" htmlFor="habit-periods">
                Number of periods
              </label>
              <input
                id="habit-periods"
                className="input"
                type="number"
                inputMode="numeric"
                min={HABIT_LIMITS.numPeriods.min}
                max={HABIT_LIMITS.numPeriods.max}
                value={numPeriods}
                onChange={(e) => setNumPeriods(e.target.value)}
                aria-invalid={Boolean(errors.numPeriods)}
                aria-describedby={
                  errors.numPeriods ? "habit-periods-error" : undefined
                }
                placeholder="4"
              />
              {errors.numPeriods ? (
                <p className="field__error" id="habit-periods-error">
                  {errors.numPeriods}
                </p>
              ) : (
                previewReady && (
                  <p className="field__hint">
                    {durationPhrase(
                      nums.intervalCount,
                      intervalUnit,
                      nums.numPeriods,
                    )}
                  </p>
                )
              )}
            </div>

            <div className="field">
              <label className="field__label" htmlFor="habit-start">
                Start date
              </label>
              <input
                id="habit-start"
                className="input"
                type="date"
                min={today || undefined}
                value={effectiveStart}
                onChange={(e) => setStartDate(e.target.value)}
                aria-invalid={Boolean(errors.startDate)}
                aria-describedby={
                  [errors.startDate ? "habit-start-error" : "", withFriends && effectiveStart === today && today ? "habit-start-warning" : ""].filter(Boolean).join(" ") || undefined
                }
              />
              {withFriends && today && effectiveStart === today && (
                <p className="field__hint" id="habit-start-warning" role="status">Starting today means others cannot join this shared habit.</p>
              )}
              {errors.startDate && (
                <p className="field__error" id="habit-start-error">
                  {errors.startDate}
                </p>
              )}
            </div>
          </div>

          </section>
          <section className="habit-card stack-lg" aria-labelledby="habit-together-heading">
            <h2 id="habit-together-heading" className="create-step"><span>3</span> Choose your company</h2>
          <fieldset className="field sharing-choice">
            <legend className="field__label">Who is this habit for?</legend>
            <label>
              <input type="radio" name="habit-sharing" checked={!withFriends}
                onChange={() => setWithFriends(false)} /> Just me
            </label>
            <label>
              <input type="radio" name="habit-sharing" checked={withFriends}
                onChange={() => setWithFriends(true)} /> With friends
            </label>
          </fieldset>
          {withFriends && (
            <div className="field-row">
              <div className="field">
                <label className="field__label" htmlFor="habit-join-by">Join by</label>
                <input id="habit-join-by" className="input" type="date"
                  min={today || undefined} max={effectiveStart || undefined}
                  value={effectiveJoinBy} onChange={(e) => setJoinBy(e.target.value)}
                  aria-invalid={Boolean(errors.joinBy)}
                  aria-describedby={`habit-join-by-hint${errors.joinBy ? " habit-join-by-error" : ""}`} />
                <p className="field__hint" id="habit-join-by-hint">Friends can join through this date, but joining closes sooner when the first member reaches the start date in their saved timezone.</p>
                {errors.joinBy && <p className="field__error" id="habit-join-by-error">{errors.joinBy}</p>}
              </div>
              <div className="field">
                <label className="field__label" htmlFor="habit-max-members">Max members</label>
                <input id="habit-max-members" className="input" type="number" inputMode="numeric"
                  min={SHARED_MEMBER_LIMITS.min} max={SHARED_MEMBER_LIMITS.max} step={1}
                  value={maxMembers} onChange={(e) => setMaxMembers(e.target.value)}
                  aria-invalid={Boolean(errors.maxMembers)}
                  aria-describedby={errors.maxMembers ? "habit-max-members-error" : "habit-max-members-hint"} />
                <p className="field__hint" id="habit-max-members-hint">2–50 people, including you.</p>
                {errors.maxMembers && <p className="field__error" id="habit-max-members-error">{errors.maxMembers}</p>}
              </div>
            </div>
          )}

          </section>

          {submitError && <div className="stack-sm"><p className="form-error" role="alert">{submitError}</p>
            <RequestFeedback pending={submitting} retry={() => void handleCreate()} />
          </div>}

          <div className="form-actions">
            <Button type="submit" variant="primary">
              Review habit
            </Button>
            <Button
              type="button"
              variant="ghost"
              onClick={() => router.push("/")}
            >
              Cancel
            </Button>
          </div>
          </div>


          </div>
          </fieldset>
          <RequestFeedback pending={submitting} label="Creating your habit…" />
        </form>
      ) : step === "invite" && createdShared ? (
        <div className="form" style={{ maxWidth: "42rem" }}>
          <Card className="habit-card">
            <h2 className="text-heading">Your shared habit is ready</h2>
            <p>{createdShared.name} has been saved. You are its first member.</p>
            <p>Joining closes after {formatDate(createdShared.join_by)}, or earlier when the first member reaches the start date in their saved timezone.</p>
            {inviteUrl && inviteAvailable ? (
              <div className="field" style={{ marginTop: "var(--space-4)" }}>
                <label className="field__label" htmlFor="habit-invite">Invite link</label>
                <input id="habit-invite" className="input" type="text" readOnly
                  value={inviteUrl} onFocus={(event) => event.currentTarget.select()} />
                <Button onClick={() => void copyInvite()}>Copy invite link</Button>
                {copyStatus && <p role="status">{copyStatus}</p>}
              </div>
            ) : !inviteUrl ? (
              <p role="status">Your habit was saved, but no invite link was returned.</p>
            ) : inviteEndedLocally || inviteUnavailable || (invitePreview.data && invitePreview.data.places_left <= 0) ? (
              <p role="status">This invitation is no longer available.</p>
            ) : invitePreview.isError ? (
              <div role="alert"><p>Couldn&apos;t check the invite. Try again.</p><Button disabled={invitePreview.isFetching} onClick={() => void invitePreview.refetch()}>{invitePreview.isFetching ? "Checking…" : "Retry invite check"}</Button></div>
            ) : (
              <p role="status">Checking invite availability…</p>
            )}
          </Card>
          <Link className="button button--primary button--md self-start" href={sharedHabitHref(createdShared.id)}>View shared habit</Link>
          <Button onClick={() => router.replace("/")}>Go to garden</Button>
        </div>
      ) : (
        <div className="form" style={{ maxWidth: "42rem" }}>
          <Card className="habit-card">
            <p className="goal-preview">{sentence}</p>
            <dl className="confirm-summary" style={{ marginTop: "var(--space-4)" }}>
              <div>
                <dt>Plant</dt>
                <dd>{selected?.label}</dd>
              </div>
              <div>
                <dt>Starts</dt>
                <dd>
                  {chosenStartDate ? formatDate(chosenStartDate) : "Today"}
                </dd>
              </div>
              <div>
                <dt>Ends</dt>
                <dd>{endDate ? formatDate(endDate) : "—"}</dd>
              </div>
              {withFriends && <>
                <div><dt>Join by</dt><dd>{formatDate(effectiveJoinBy)}</dd></div>
                <div><dt>Max members</dt><dd>{maxMembers} (including you)</dd></div>
              </>}
            </dl>
          </Card>

          {withFriends && today && effectiveStart === today && <p className="confirm-note" role="status">Starting today means others cannot join this shared habit.</p>}
          <p className="confirm-note">
            {withFriends
              ? "The goal and start date lock once a friend joins. After the habit starts, nothing can be edited."
              : "Goal, period, and duration can't be changed after you create the habit. To fix a mistake, delete the habit and create it again."}
          </p>

          {submitError && <div className="stack-sm"><p className="form-error" role="alert">{submitError}</p>
            <RequestFeedback pending={submitting} retry={() => void handleCreate()} />
          </div>}

          <RequestFeedback pending={submitting} label="Creating your habit…" />
          <div className="form-actions">
            <Button
              type="button"
              variant="primary"
              disabled={submitting}
              onClick={() => void handleCreate()}
            >
              {submitting ? "Creating…" : "Create habit"}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={submitting}
              onClick={() => setStep("edit")}
            >
              Back
            </Button>
          </div>
        </div>
      )}
    </main>
  )
}

/** A random seed for the plant preview, so "Generate another" shows a new one. */
function randomSeed(): number {
  return Math.floor(Math.random() * 100000)
}

function inRange(value: number, range: { min: number; max: number }): boolean {
  return Number.isInteger(value) && value >= range.min && value <= range.max
}
