import {cleanup, fireEvent, render, screen, waitFor} from '@testing-library/react';
import {afterEach, describe, expect, it, vi} from 'vitest';
import {CreateStaffAccountModal} from '@/components/api/admin/create-staff-account-modal';
const {request, invalidate} = vi.hoisted(() => ({request:vi.fn(), invalidate:vi.fn()}));
vi.mock('@/lib/api/client',()=>({apiRequest:request}));
vi.mock('@tanstack/react-query',()=>({useQueryClient:()=>({invalidateQueries:invalidate})}));
vi.mock('@/components/ui/overlays',()=>({Dialog:({children})=><div>{children}</div>,DialogContent:({children,title})=><section aria-label={title}>{children}</section>}));
vi.mock('sonner',()=>({toast:{success:vi.fn()}}));
afterEach(()=>{cleanup();vi.clearAllMocks()});
describe('canonical staff creation',()=>{
  it('offers internal roles and enforces composition and confirmation before submission',async()=>{
    render(<CreateStaffAccountModal open onOpenChange={vi.fn()}/>);
    expect(screen.getAllByRole('option').map(x=>x.value)).toEqual(['RECRUITER','HR_MANAGER','REVIEWER']);
    const submit=screen.getByRole('button',{name:'Create Account'});
    const password=screen.getByLabelText('Password'),confirm=screen.getByLabelText('Confirm Password');
    for(const value of ['Ab1!','abcdef1!','ABCDEF1!','Abcdefg!','Abcdefg1']){
      fireEvent.change(password,{target:{value}});fireEvent.change(confirm,{target:{value}});expect(submit.disabled).toBe(true);
    }
    fireEvent.change(password,{target:{value:'Abcdef1!'}});fireEvent.change(confirm,{target:{value:'Different1!'}});expect(submit.disabled).toBe(true);
    fireEvent.change(confirm,{target:{value:'Abcdef1!'}});expect(submit.disabled).toBe(false);
    fireEvent.click(screen.getByRole('button',{name:'Show Password'}));expect(password.type).toBe('text');expect(confirm.type).toBe('password');expect(document.activeElement).toBe(password);
    fireEvent.click(screen.getByRole('button',{name:'Hide Password'}));expect(password.value).toBe('Abcdef1!');
  });
  it('preserves values after errors and submits a single local staff request while pending',async()=>{
    const close=vi.fn();render(<CreateStaffAccountModal open onOpenChange={close}/>);
    fireEvent.change(screen.getByLabelText('Full Name'),{target:{value:'Fictional Recruiter'}});
    fireEvent.change(screen.getByLabelText('Work Email'),{target:{value:'fictional@example.test'}});
    fireEvent.change(screen.getByLabelText('Password'),{target:{value:'Abcdef1!'}});
    fireEvent.change(screen.getByLabelText('Confirm Password'),{target:{value:'Abcdef1!'}});
    request.mockRejectedValueOnce(new Error('Email already exists.'));
    const form=screen.getByRole('button',{name:'Create Account'}).closest('form');fireEvent.submit(form);
    await screen.findByText('Email already exists.');expect(close).not.toHaveBeenCalled();expect(screen.getByLabelText('Password').value).toBe('Abcdef1!');
    let resolve;request.mockImplementationOnce(()=>new Promise(r=>{resolve=r}));fireEvent.submit(form);fireEvent.submit(form);
    expect(request).toHaveBeenCalledTimes(2);expect(request).toHaveBeenLastCalledWith('/admin-auth/accounts',{method:'POST',admin:true,body:{fullName:'Fictional Recruiter',email:'fictional@example.test',role:'RECRUITER',password:'Abcdef1!'}});
    resolve({data:{}});await waitFor(()=>expect(close).toHaveBeenCalledWith(false));expect(invalidate).toHaveBeenCalled();
  });
});
