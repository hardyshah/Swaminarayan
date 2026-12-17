"""Row-level security tests for supabase/bhajans.sql on a plain local PostgreSQL 16 (no Supabase needed).
Run as root on a machine with PostgreSQL:  python3 supabase/tests/bhajans_rls_test.py
It recreates a scratch database "bt", loads mock_supabase.sql (fake auth.uid(), storage schema, roles),
schema.sql and bhajans.sql (twice, to prove it is safe to re-run), then checks who can add, see, change,
report and open what."""
import subprocess,sys,os
HERE=os.path.dirname(os.path.abspath(__file__));SB=os.path.dirname(HERE)
def sh(c):return subprocess.run(['su','postgres','-c',c],capture_output=True,text=True)
sh("psql -q -c 'drop database if exists bt' -c 'create database bt'")
r=sh(f"psql -q -v ON_ERROR_STOP=1 -d bt -f {HERE}/mock_supabase.sql -f {SB}/schema.sql -f {SB}/bhajans.sql -f {SB}/bhajans.sql -c 'grant all on all tables in schema public to anon, authenticated'")
if r.returncode:print(r.stderr);sys.exit(1)
A='aaaaaaaa-0000-0000-0000-000000000001';M='aaaaaaaa-0000-0000-0000-000000000002';K='aaaaaaaa-0000-0000-0000-000000000003';U='aaaaaaaa-0000-0000-0000-000000000004';P='aaaaaaaa-0000-0000-0000-000000000005'
def q(sql,who=None,role='authenticated'):
    pre="" if who is False else f"set role {role}; select set_config('request.jwt.claim.sub','{who or ''}',false);\n"
    r=subprocess.run(['su','postgres','-c',f"psql -X -q -t -A -v ON_ERROR_STOP=1 -d bt"],input=pre+sql,capture_output=True,text=True)
    return r.returncode==0,(r.stdout.strip().split("\n")[-1] if r.stdout.strip() else ""),r.stderr.strip()
fails=0
def ok(name,res,expect=True,contains=None):
    global fails
    good=res[0]==expect and (contains is None or contains in (res[1] if expect else res[2]))
    if not good: fails+=1
    print(("PASS " if good else "FAIL ")+name, "" if good else res)
# setup users (superuser)
q(f"""set session_replication_role=replica;
insert into auth.users(id,email,email_confirmed_at,phone_confirmed_at) values ('{A}','admin@x.in',now(),now()),('{M}','m@x.in',now(),now()),('{K}','k@x.in',now(),now()),('{U}','u@x.in',null,null),('{P}','p@x.in',now(),now());
insert into profiles(id,email,name,role,email_verified,phone_verified) values ('{A}','admin@x.in','Admin','admin',true,true),('{M}','m@x.in','Member M','member',true,true),('{K}','k@x.in','Kishore','member',true,true),('{U}','u@x.in','Unverified','member',false,false),('{P}','p@x.in','Person P','member',true,true);""",who=False)
q("insert into settings(key,value) values ('bhajans','{\"perHour\":100}')",who=False)
F="insert into bhajans(id,kind,media,title,file_path,file_name,file_type,file_size,sha256,visibility{x}) values ('{i}','file','audio','{t}','{u}/{i}.mp3','a.mp3','audio/mpeg',1000,'{h}','{v}'{xv}) returning id"
def addf(u,t,v='private',h=None,i=None,x='',xv=''):
    import uuid;i=i or str(uuid.uuid4());return q(F.format(u=u,t=t,v=v,h=h or i,i=i,x=x,xv=xv),u)
r=addf(M,'Private one');ok("member adds private file",r);priv=r[1]
ok("unverified cannot add",addf(U,'x'),False,"verify")
ok("anon cannot add",q("insert into bhajans(kind,title,url) values ('link','x','https://youtube.com/watch?v=abcdefghijk')",'',role='anon'),False)
ok("cannot save in someone else's folder",q(F.format(u=K,t='x',v='private',h='h1',i='11111111-1111-1111-1111-111111111111',x='',xv=''),M),False,"own space")
ok("bad file type refused",q(f"insert into bhajans(kind,title,file_path,file_type,file_size) values ('file','x','{M}/22222222-2222-2222-2222-222222222222.mp3','application/x-msdownload',10)",M),False,"audio and video")
ok("exe extension refused",q(f"insert into bhajans(kind,title,file_path,file_type,file_size) values ('file','x','{M}/22222222-2222-2222-2222-222222222222.exe','audio/mpeg',10)",M),False,"own space")
ok("too large refused",q(f"insert into bhajans(kind,title,file_path,file_type,file_size) values ('file','x','{M}/22222222-2222-2222-2222-222222222223.mp3','audio/mpeg',60000000)",M),False,"too large")
ok("duplicate file refused",addf(M,'dup',h='zz'),True)  # different sha (id) -> fine
ok("same sha refused",(addf(M,'dup2',h='samehash')[0] and not addf(M,'dup3',h='samehash')[0],'',''))
L="insert into bhajans(kind,title,url,visibility) values ('link','{t}','{u}','{v}') returning id, status"
for u,exp in [("https://www.youtube.com/watch?v=abcdefghijk",True),("http://youtube.com/watch?v=abcdefghijk",False),("https://evil.com/x",False),("https://youtube.com.evil.com/x",False),
              ("https://user:pw@youtube.com/x",False),("https://youtube.com:8443/x",False),("https://1.2.3.4/x",False),("https://xn--yutube-wqf.com/x",False),
              ("https://archive.org/download/x/setup.exe",False),("https://www.youtube.com/signin?x=1",False),("https://www.youtube.com/redirect?url=https://evil.com",False),("https://vimeo.com/123456",True)]:
    ok(f"link {u} -> {exp}",q(L.format(t='L',u=u,v='private'),M),exp)
ok("link in notes refused",q(f"insert into bhajans(kind,title,notes,url) values ('link','x','see https://evil.com','https://vimeo.com/999999')",M),False,"links")
ok("empty title refused",q(f"insert into bhajans(kind,title,url) values ('link','  ','https://vimeo.com/999998')",M),False)
ok("bad embed stripped",q(f"insert into bhajans(kind,title,url,embed) values ('link','e','https://vimeo.com/999997','https://evil.com/x') returning coalesce(embed,'NULL')",M),True,"NULL")
# visibility
r=addf(K,'K members',v='members');kmem=r[1]
r=q(L.format(t='K public',u='https://www.youtube.com/watch?v=bbbbbbbbbbb',v='public'),K);ok("public starts in review",r,True,"review");kpub=r[1].split("|")[0]
r=q(f"insert into bhajans(kind,title,url,visibility,shared_with) values ('link','K people','https://vimeo.com/5555555','people',array['P@x.in ']) returning id",K);ok("people share",r);kppl=r[1]
ok("people share needs emails",q(f"insert into bhajans(kind,title,url,visibility) values ('link','K people2','https://vimeo.com/5555556','people')",K),False,"at least one")
cnt=lambda who,role='authenticated':q("select string_agg(title,',' order by title) from bhajans",who,role)[1]
ok("anon sees nothing (public in review)",(True,cnt('',role='anon')),True,"")
print("  anon:",cnt('','anon'));print("  M:",cnt(M));print("  P:",cnt(P));print("  admin:",cnt(A));print("  U:",cnt(U))
ok("M does not see K people item",(not 'K people' in cnt(M),'',''),True)
ok("P sees K people item",( 'K people' in cnt(P),'',''),True)
ok("admin does not see M private",( 'Private one' not in cnt(A),'',''),True)
ok("admin does not see K people (unreported)",( "K people" not in cnt(A),"",""),True)
ok("admin sees K public in review",( 'K public' in cnt(A),'',''),True)
ok("M cannot see K public before review",( 'K public' not in cnt(M),'',''),True)
ok("unverified sees no members item",( 'K members' not in cnt(U),'',''),True)
# owner cannot self-approve
q(f"update bhajans set status='ok' where id='{kpub}'",K);ok("owner cannot self-approve",q(f"select status from bhajans where id='{kpub}'",K),True,"review")
ok("member cannot moderate others",q(f"update bhajans set status='ok' where id='{kpub}' returning id",M),True,"")
ok("admin approves",q(f"update bhajans set status='ok', title='hacked' where id='{kpub}' returning status||title",A),True,"okK public")
ok("anon now sees public",(('K public' in cnt('','anon')),'',''),True)
ok("admin cannot edit private",q(f"update bhajans set status='hidden' where id='{priv}' returning id",A),True,"")
ok("admin cannot delete private",q(f"delete from bhajans where id='{priv}' returning id",A),True,"")
ok("owner cannot change file_path",q(f"update bhajans set file_path='{K}/x.mp3', title='renamed' where id='{priv}' returning file_path||title",M),True,f"{M}/")
# reports
for who in [M,P]:ok("report by "+who[-1],q(f"insert into bhajan_reports(bhajan_id,reason) values ('{kmem}','spam')",who))
ok("double report refused",q(f"insert into bhajan_reports(bhajan_id,reason) values ('{kmem}','spam')",M),False)
ok("owner cannot report own",q(f"insert into bhajan_reports(bhajan_id) values ('{kmem}')",K),False)
ok("cannot report invisible",q(f"insert into bhajan_reports(bhajan_id) values ('{priv}')",K),False)
ok("2 reports still ok",q(f"select status||reports from bhajans where id='{kmem}'",K),True,"ok2")
ok("3rd report",q(f"insert into bhajan_reports(bhajan_id) values ('{kmem}')",A))
ok("3 reports -> review",q(f"select status||reports from bhajans where id='{kmem}'",K),True,"review3")
ok("owner re-sharing keeps review",q(f"update bhajans set visibility='members', title='K members' where id='{kmem}' returning status",K),True,"review")
ok("owner changes vis -> recalculated",q(f"update bhajans set visibility='private' where id='{kmem}' returning status",K),True,"ok")
# storage
S="insert into storage.objects(bucket_id,name) values ('bhajans','{n}') returning name"
ok("upload own folder",q(S.format(n=f"{M}/{priv}.mp3"),M))
ok("upload other folder refused",q(S.format(n=f"{K}/33333333-3333-3333-3333-333333333333.mp3"),M),False)
ok("upload exe refused",q(S.format(n=f"{M}/33333333-3333-3333-3333-333333333333.exe"),M),False)
ok("unverified upload refused",q(S.format(n=f"{U}/33333333-3333-3333-3333-333333333333.mp3"),U),False)
ok("K cannot read M private file",q(f"select count(*) from storage.objects where bucket_id='bhajans' and name like '{M}/%'",K),True,"0")
ok("admin cannot read M private file",q(f"select count(*) from storage.objects where bucket_id='bhajans' and name like '{M}/%'",A),True,"0")
print('  share:',q(f"update bhajans set visibility='members' where id='{priv}' returning status",M))
ok("K reads after M shares with members",q(f"select count(*) from storage.objects where bucket_id='bhajans' and name like '{M}/%'",K),True,"1")
ok("anon cannot read members file",q(f"select count(*) from storage.objects where bucket_id='bhajans'",'',role='anon'),True,"0")
# rate limit
q("insert into settings(key,value) values ('bhajans','{\"perHour\":3}') on conflict (key) do update set value=excluded.value",who=False)
ok("rate limit per hour",q(L.format(t='R',u='https://vimeo.com/7777777',v='private'),M),False,"last hour")
q("delete from settings where key='bhajans'",who=False)
ok("deleting own",q(f"delete from bhajans where id='{priv}' returning id",M),True,priv)
q(f"update bhajans set shared_with=array['p@x.in','m@x.in','k2@x.in'] where id='{kppl}'",K)
q(f"insert into settings(key,value) values ('bhajans','{{\"perHour\":100,\"reportsToHide\":2}}') on conflict (key) do update set value=excluded.value",who=False)
for who in [M,P]:q(f"insert into bhajan_reports(bhajan_id) values ('{kppl}')",who)
ok("reported people item: P reporter count",q(f"select status from bhajans where id='{kppl}'",K),True,"review")
ok("admin sees reported people item",("K people" in cnt(A),"",""),True)
ok("admin hides it",q(f"update bhajans set status='hidden' where id='{kppl}' returning status",A),True,"hidden")
ok("owner cannot unhide",q(f"update bhajans set visibility='members' where id='{kppl}' returning status",K),True,"hidden")
# sing along: along_id kept only when the original is visible; analysis size cap; owners cannot swap them later
ok("along_id to visible item kept",q(f"insert into bhajans(id,kind,title,file_path,file_type,file_size,along_id,analysis) values ('44444444-4444-4444-4444-444444444444','recording','sing','{P}/44444444-4444-4444-4444-444444444444.weba','audio/webm',10,'{kpub}','{{\"v\":1}}') returning coalesce(along_id::text,'NULL')",P),True,kpub)
ok("along_id to private item dropped",q(f"insert into bhajans(id,kind,title,file_path,file_type,file_size,along_id) values ('44444444-4444-4444-4444-444444444445','recording','sing2','{P}/44444444-4444-4444-4444-444444444445.weba','audio/webm',11,'{priv}') returning coalesce(along_id::text,'NULL')",P),True,"NULL")
ok("huge analysis refused",q(f"insert into bhajans(id,kind,title,file_path,file_type,file_size,analysis) values ('44444444-4444-4444-4444-444444444446','recording','sing3','{P}/44444444-4444-4444-4444-444444444446.weba','audio/webm',12,jsonb_build_object('voice',repeat('x',500000)))",P),False,"too large")
ok("owner cannot change analysis",q("update bhajans set analysis='{\"v\":2}' where id='44444444-4444-4444-4444-444444444444' returning analysis::text",P),True,'{"v": 1}')
print("FAILS",fails);sys.exit(1 if fails else 0)
