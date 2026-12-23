// @vitest-environment jsdom
import '@testing-library/jest-dom/vitest';
import {it,expect,vi,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {MemoryRouter} from 'react-router-dom';
import {QueryClient,QueryClientProvider} from '@tanstack/react-query';
import {App} from '../src/App';
afterEach(()=>{cleanup();vi.unstubAllGlobals();});
it('updates active auth observers on login and logout without a page reload',async()=>{
  let loggedIn=false;
  const user={id:'u',username:'coordinator',role:'COORDINATOR',staffId:null};
  vi.stubGlobal('fetch',vi.fn(async(url:string)=>{
    if(url==='/api/auth/login'){loggedIn=true;return new Response(JSON.stringify({data:user}));}
    if(url==='/api/auth/logout'){loggedIn=false;return new Response(JSON.stringify({data:{loggedOut:true}}));}
    if(url==='/api/auth/me')return loggedIn?new Response(JSON.stringify({data:user})):new Response(JSON.stringify({error:{code:'UNAUTHENTICATED',message:'Please log in'}}),{status:401});
    return new Response(JSON.stringify({data:url.includes('/rosters/')?null:[]}));
  }));
  render(<MemoryRouter initialEntries={['/login']}><QueryClientProvider client={new QueryClient({defaultOptions:{queries:{retry:false}}})}><App/></QueryClientProvider></MemoryRouter>);
  await userEvent.type(screen.getByLabelText('Username'),'coordinator');
  await userEvent.type(screen.getByLabelText('Password'),'local-password');
  await userEvent.click(screen.getByRole('button',{name:'Sign in'}));
  expect(await screen.findByRole('heading',{name:'A clear view of exam season'})).toBeInTheDocument();
  await userEvent.click(screen.getByRole('button',{name:'Sign out'}));
  expect(await screen.findByRole('button',{name:'Sign in'})).toBeInTheDocument();
});
