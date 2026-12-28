"use client";

import type { LocalDate } from "@/shared/domain/local-date";
import { supabase, unwrap } from "@/shared/infrastructure/supabase/client";
import type { FundRepository } from "../application/funds";
import type { Entry, EntryKind, Fund } from "../domain/fund";

type FundRow = { id: string; group_id: string; custodian: string };
type EntryRow = { id: string; kind: string; member: string | null; amount: number; happened_on: string; note: string; voided_at: string | null; void_reason: string };

const FUND = "id, group_id, custodian";
const toFund = (r: FundRow): Fund => ({ id: r.id, groupId: r.group_id, custodian: r.custodian });

export const supabaseFundRepository: FundRepository = {
  async mine() {
    return (unwrap(await supabase().from("group_funds").select(FUND).order("created_at")) as FundRow[]).map(toFund);
  },

  async byGroup(groupId) {
    const row = unwrap(await supabase().from("group_funds").select(FUND).eq("group_id", groupId).maybeSingle()) as FundRow | null;
    return row ? toFund(row) : null;
  },

  async open(groupId) {
    unwrap(await supabase().from("group_funds").insert({ group_id: groupId }));
  },

  async totals(fundId) {
    const [t] = unwrap(await supabase().rpc("fund_totals", { p_fund: fundId })) as { contributed: number; spent: number }[];
    return { contributed: Number(t.contributed), spent: Number(t.spent) };
  },

  async entries(fundId) {
    const rows = unwrap(
      await supabase().from("fund_entries").select("id, kind, member, amount, happened_on, note, voided_at, void_reason").eq("fund_id", fundId).order("happened_on", { ascending: false }).order("created_at", { ascending: false }),
    ) as EntryRow[];
    return rows.map(
      (r): Entry => ({ id: r.id, kind: r.kind as EntryKind, member: r.member, amount: Number(r.amount), on: r.happened_on as LocalDate, note: r.note, voided: r.voided_at ? r.void_reason : null }),
    );
  },

  async add(fundId, e) {
    unwrap(await supabase().rpc("add_fund_entry", { p_fund: fundId, p_kind: e.kind, p_member: e.member, p_amount: e.amount, p_on: e.on, p_note: e.note }));
  },

  async void(entryId, reason) {
    unwrap(await supabase().rpc("void_fund_entry", { p_entry: entryId, p_reason: reason }));
  },
};
