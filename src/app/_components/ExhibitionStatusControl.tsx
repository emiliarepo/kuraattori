"use client";

import { useState, type FormEvent } from "react";

import { refreshStatusData } from "~/app/_components/refresh-status-action";
import {
  StatusActions,
  type ExhibitionStatus,
} from "~/app/_components/StatusActions";
import { VisitRating } from "~/app/_components/VisitRating";
import { todayInHelsinki } from "~/domain/dates";
import { type VisitRating as Rating } from "~/domain/rating-nudges";
import {
  clearingLosesHistory,
  visitDate,
  VISIT_NOTE_MAX_LENGTH,
  type Visit,
} from "~/domain/visits";
import { useI18n } from "~/i18n/client";
import { INTL_LOCALE } from "~/i18n/locales";
import { api } from "~/trpc/react";

interface Draft {
  visitedOn: string;
  note: string;
}

const inputClass = "border-rule-soft bg-bg text-fg w-full border px-2 py-2";

export function ExhibitionStatusControl({
  exhibitionId,
  initialStatus,
  startDate,
  initialVisits,
  initialRating,
}: {
  exhibitionId: number;
  initialStatus: ExhibitionStatus | null;
  startDate: string;
  initialVisits: readonly Visit[];
  initialRating: Rating | null;
}) {
  const { t, locale } = useI18n();
  const detail = t.pages.detail;
  const visitDateFormat = new Intl.DateTimeFormat(INTL_LOCALE[locale], {
    timeZone: "Europe/Helsinki",
    day: "numeric",
    month: "numeric",
    year: "numeric",
  });
  const formatDay = (day: string) => visitDateFormat.format(visitDate(day));
  const today = todayInHelsinki();
  const [status, setStatus] = useState(initialStatus);
  const [visits, setVisits] = useState(initialVisits);
  const [drafts, setDrafts] = useState<Record<number, Draft>>({});
  const [adding, setAdding] = useState(false);
  const [stale, setStale] = useState(false);
  const mutation = api.userExhibition.setStatus.useMutation();

  const draftOf = (visit: Visit): Draft =>
    drafts[visit.id] ?? { visitedOn: visit.visitedOn, note: visit.note ?? "" };

  function replaceVisits(next: readonly Visit[], settledId?: number) {
    setVisits(next);
    if (settledId !== undefined)
      setDrafts((current) =>
        Object.fromEntries(
          Object.entries(current).filter(([id]) => Number(id) !== settledId),
        ),
      );
    void refreshStatusData();
  }

  function handleChange(next: ExhibitionStatus | null) {
    const shown = visits.map((visit) => ({ note: draftOf(visit).note }));
    if (
      status === "visited" &&
      next !== "visited" &&
      clearingLosesHistory(shown) &&
      !window.confirm(
        visits.length > 1
          ? detail.clearVisitsConfirm(visits.length)
          : detail.clearVisitConfirm,
      )
    )
      return;
    const previous = status;
    setStatus(next);
    setStale(false);
    mutation.mutate(
      {
        exhibitionId,
        status: next,
        expected: previous,
        expectedVisitIds: visits.map((visit) => visit.id),
      },
      {
        onSuccess: (result) => {
          setDrafts({});
          setAdding(false);
          replaceVisits(result.visits);
        },
        onError: (error) => {
          setStatus(previous);
          setStale(error.data?.code === "CONFLICT");
        },
      },
    );
  }

  const latest = visits[0]?.visitedOn ?? today;
  const takenDays = new Set(visits.map((visit) => visit.visitedOn));

  return (
    <div className="visit-controls flex flex-col gap-3">
      <StatusActions
        status={status}
        onChange={handleChange}
        disabledStatuses={startDate > today ? ["visited"] : []}
      />
      {(stale || mutation.isError) && (
        <p role="alert" className="font-sans text-sm">
          {stale ? detail.statusStale : detail.statusError}
        </p>
      )}
      {status === "visited" && (
        <div className="visit-paper flex flex-col gap-4 text-sm">
          <div className="visit-heading">
            <strong role="status">
              {mutation.isPending ? t.ui.updating : detail.logged}
            </strong>
            <p>
              {detail.visitedOn(formatDay(latest))}
              {visits.length > 1 && ` · ${detail.visitCount(visits.length)}`}
            </p>
          </div>
          <div className="visit-rating">
            <b>{detail.yourRating}</b>
            <VisitRating
              exhibitionId={exhibitionId}
              initialRating={initialRating}
            />
          </div>
          {visits.map((visit, index) => (
            <VisitEditor
              key={visit.id}
              exhibitionId={exhibitionId}
              visit={visit}
              draft={draftOf(visit)}
              onDraft={(draft) =>
                setDrafts((current) => ({ ...current, [visit.id]: draft }))
              }
              onVisits={(next) => replaceVisits(next, visit.id)}
              legend={detail.visitLegend(formatDay(visit.visitedOn))}
              multiple={visits.length > 1}
              primary={visits.length === 1 && !adding}
              separated={index > 0}
              startDate={startDate}
              today={today}
              takenDays={takenDays}
              formatDay={formatDay}
            />
          ))}
          <div className="visit-footer">
            {!mutation.isPending && (
              <AddVisit
                exhibitionId={exhibitionId}
                open={adding || visits.length === 0}
                onOpen={setAdding}
                onVisits={(next) => {
                  setAdding(false);
                  replaceVisits(next);
                }}
                startDate={startDate}
                today={today}
                takenDays={takenDays}
              />
            )}
            <button
              type="button"
              className="undo-log"
              disabled={mutation.isPending}
              onClick={() => handleChange(null)}
            >
              {visits.length > 1 ? detail.clearAll : detail.undoLog}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function VisitEditor({
  exhibitionId,
  visit,
  draft,
  onDraft,
  onVisits,
  legend,
  multiple,
  primary,
  separated,
  startDate,
  today,
  takenDays,
  formatDay,
}: {
  exhibitionId: number;
  visit: Visit;
  draft: Draft;
  onDraft: (draft: Draft) => void;
  onVisits: (visits: readonly Visit[]) => void;
  legend: string;
  multiple: boolean;
  primary: boolean;
  separated: boolean;
  startDate: string;
  today: string;
  takenDays: ReadonlySet<string>;
  formatDay: (day: string) => string;
}) {
  const { t } = useI18n();
  const detail = t.pages.detail;
  const update = api.userExhibition.updateVisit.useMutation();
  const remove = api.userExhibition.removeVisit.useMutation();
  const [editingDate, setEditingDate] = useState(false);
  const [duplicate, setDuplicate] = useState(false);

  function save() {
    if (draft.visitedOn !== visit.visitedOn && takenDays.has(draft.visitedOn)) {
      setDuplicate(true);
      return;
    }
    setDuplicate(false);
    remove.reset();
    update.mutate(
      { exhibitionId, visitId: visit.id, ...draft },
      {
        onSuccess: (result) => {
          setEditingDate(false);
          onVisits(result.visits);
        },
        onError: (error) => setDuplicate(error.data?.code === "CONFLICT"),
      },
    );
  }

  function handleRemove() {
    if (
      (visit.note || draft.note) &&
      !window.confirm(detail.removeVisitConfirm(formatDay(visit.visitedOn)))
    )
      return;
    update.reset();
    setDuplicate(false);
    remove.mutate(
      { exhibitionId, visitId: visit.id },
      { onSuccess: (result) => onVisits(result.visits) },
    );
  }

  return (
    <fieldset className={separated ? "border-rule-soft border-t pt-3" : ""}>
      <legend className={multiple ? "text-kicker mb-3" : "sr-only"}>
        {legend}
      </legend>
      <div className="flex flex-col gap-3">
        {!editingDate ? (
          <button
            className="change-day"
            type="button"
            onClick={() => setEditingDate(true)}
          >
            {detail.changeDay}
          </button>
        ) : (
          <div className="flex flex-wrap items-end gap-3">
            <label className="flex flex-1 flex-col gap-1">
              <span className="text-kicker text-muted">{detail.visitDate}</span>
              <input
                type="date"
                min={startDate}
                max={today}
                value={draft.visitedOn}
                onChange={(event) =>
                  onDraft({ ...draft, visitedOn: event.target.value })
                }
                className={inputClass}
              />
            </label>
            <button
              type="button"
              className="change-day"
              disabled={update.isPending}
              onClick={() => {
                onDraft({ ...draft, visitedOn: visit.visitedOn });
                setDuplicate(false);
                setEditingDate(false);
              }}
            >
              {detail.cancelVisit}
            </button>
          </div>
        )}
        <label className="flex flex-col gap-1">
          <span className="text-kicker text-muted">{detail.visitNote}</span>
          <textarea
            placeholder={detail.notePrompt}
            maxLength={VISIT_NOTE_MAX_LENGTH}
            value={draft.note}
            onChange={(event) =>
              onDraft({ ...draft, note: event.target.value })
            }
            rows={2}
            className="visit-note"
          />
        </label>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            onClick={save}
            disabled={
              update.isPending ||
              remove.isPending ||
              !draft.visitedOn ||
              (draft.visitedOn === visit.visitedOn &&
                draft.note === (visit.note ?? ""))
            }
            className={`btn ${primary ? "btn-primary" : "btn-secondary"} disabled:opacity-60`}
          >
            {update.isPending ? detail.saving : detail.saveVisit}
          </button>
          {multiple && (
            <button
              type="button"
              onClick={handleRemove}
              disabled={update.isPending || remove.isPending}
              className="btn btn-secondary disabled:opacity-60"
            >
              {detail.removeVisit}
            </button>
          )}
        </div>
        {duplicate ? (
          <p role="alert">{detail.duplicateVisit}</p>
        ) : update.isError ? (
          <p role="alert">{detail.visitSaveError}</p>
        ) : (
          update.isSuccess && <p role="status">{detail.visitSaved}</p>
        )}
        {remove.isError && <p role="alert">{detail.visitRemoveError}</p>}
      </div>
    </fieldset>
  );
}

function AddVisit({
  exhibitionId,
  open,
  onOpen,
  onVisits,
  startDate,
  today,
  takenDays,
}: {
  exhibitionId: number;
  open: boolean;
  onOpen: (open: boolean) => void;
  onVisits: (visits: readonly Visit[]) => void;
  startDate: string;
  today: string;
  takenDays: ReadonlySet<string>;
}) {
  const { t } = useI18n();
  const detail = t.pages.detail;
  const add = api.userExhibition.addVisit.useMutation();
  const [visitedOn, setVisitedOn] = useState(takenDays.has(today) ? "" : today);
  const [note, setNote] = useState("");
  const [duplicate, setDuplicate] = useState(false);
  const [added, setAdded] = useState(false);

  function start() {
    setVisitedOn(takenDays.has(today) ? "" : today);
    setNote("");
    setDuplicate(false);
    setAdded(false);
    add.reset();
    onOpen(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (takenDays.has(visitedOn)) {
      setDuplicate(true);
      return;
    }
    setDuplicate(false);
    add.mutate(
      { exhibitionId, visitedOn, note },
      {
        onSuccess: (result) => {
          setAdded(true);
          onVisits(result.visits);
        },
        onError: (error) => setDuplicate(error.data?.code === "CONFLICT"),
      },
    );
  }

  if (!open)
    return (
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={start}
          className="btn btn-secondary self-start"
        >
          {detail.addVisit}
        </button>
        {added && <p role="status">{detail.visitAdded}</p>}
      </div>
    );
  return (
    <form onSubmit={submit} className="border-rule-soft border-t pt-3">
      <fieldset>
        <legend className="text-kicker mb-3">{detail.newVisit}</legend>
        <div className="flex flex-col gap-3">
          <label className="flex flex-col gap-1">
            <span className="text-kicker text-muted">{detail.visitDate}</span>
            <input
              type="date"
              required
              min={startDate}
              max={today}
              value={visitedOn}
              onChange={(event) => setVisitedOn(event.target.value)}
              className={inputClass}
            />
          </label>
          <label className="flex flex-col gap-1">
            <span className="text-kicker text-muted">{detail.visitNote}</span>
            <textarea
              maxLength={VISIT_NOTE_MAX_LENGTH}
              value={note}
              onChange={(event) => setNote(event.target.value)}
              rows={3}
              className={inputClass}
            />
          </label>
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={add.isPending}
              className="btn btn-primary disabled:opacity-60"
            >
              {add.isPending ? detail.saving : detail.addVisit}
            </button>
            {takenDays.size > 0 && (
              <button
                type="button"
                onClick={() => onOpen(false)}
                className="btn btn-secondary"
              >
                {detail.cancelVisit}
              </button>
            )}
          </div>
          {duplicate ? (
            <p role="alert">{detail.duplicateVisit}</p>
          ) : (
            add.isError && <p role="alert">{detail.visitAddError}</p>
          )}
        </div>
      </fieldset>
    </form>
  );
}
