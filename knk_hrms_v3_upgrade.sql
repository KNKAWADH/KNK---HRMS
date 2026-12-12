-- =====================================================================
-- KNK HRMS v3 UPGRADE (run once in Supabase SQL Editor; safe to re-run)
-- Adds: Inactive status, Archive flag, safe Delete of employees
-- =====================================================================

alter type employee_status add value if not exists 'inactive';
alter table employees add column if not exists archived boolean not null default false;

-- Delete employees completely (HR admin only). Removes their attendance,
-- leave, onboarding, exit and other linked records first.
create or replace function delete_employees(p_ids uuid[]) returns int
language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not is_admin() then raise exception 'Only HR admin can delete employees'; end if;
  if my_emp_id() = any(p_ids) then raise exception 'You cannot delete your own record'; end if;

  update employees        set reports_to = null where reports_to = any(p_ids);
  update leave_requests   set approver_id = null where approver_id = any(p_ids);
  update salary_structures set created_by = null where created_by = any(p_ids);
  update payroll_runs     set locked_by = null where locked_by = any(p_ids);
  update advances         set approved_by = null where approved_by = any(p_ids);
  update conduct_records  set recorded_by = null where recorded_by = any(p_ids);

  delete from attendance_logs    where employee_id = any(p_ids);
  delete from attendance_days    where employee_id = any(p_ids);
  delete from leave_requests     where employee_id = any(p_ids);
  delete from leave_balances     where employee_id = any(p_ids);
  delete from payslips           where employee_id = any(p_ids);
  delete from salary_structures  where employee_id = any(p_ids);
  delete from incentive_entries  where employee_id = any(p_ids);
  delete from advances           where employee_id = any(p_ids);
  delete from conduct_records    where employee_id = any(p_ids);
  delete from employee_documents where employee_id = any(p_ids);
  delete from onboarding_tasks   where employee_id = any(p_ids);
  delete from exits              where employee_id = any(p_ids);
  delete from employees          where id = any(p_ids);
  get diagnostics n = row_count;
  return n;
end $$;
grant execute on function delete_employees(uuid[]) to authenticated;

select 'HRMS v3 upgrade installed' as result;
