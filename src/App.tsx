import { BrowserRouter, Navigate, NavLink, Route, Routes, useLocation, useNavigate } from 'react-router-dom'
import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import {
  AlertTriangle, BarChart3, Boxes, ChevronDown, CircleDollarSign, ClipboardList,
  Factory, FileText, LayoutDashboard, Menu, Package, ReceiptText, Search,
  Settings, ShoppingCart, Truck, Users, X, LogOut, Bell, Eye, EyeOff,
  Plus, PackageCheck, WalletCards, Scale, Download, Printer, Check
} from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, Line, LineChart, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Cell } from 'recharts'
import { demoAccounts, hasPermission, roleHome, type Permission, type Role } from './auth/roles'
import './App.css'

type Status = 'Submitted' | 'Approved' | 'Rejected' | 'Invoiced' | 'Dispatched'

interface Material { id:string; name:string; category:string; qty:number; unit:string; reorder:number; cost:number }
interface Customer { id:string; name:string; type:'Retailer'|'Distributor'; gstin:string; state:string; phone:string }
interface Product { id:string; name:string; category:string; pack:string; price:number; hsn:string; gst:number; stock:number }
interface Order { id:string; date:string; salesman:string; customer:string; customerType:string; product:string; qty:number; amount:number; status:Status }
interface LedgerRow { id:string; date:string; item:string; type:string; source:string; inQty:number; outQty:number; balance:number; user:string }
interface Payment { id:string; invoiceId?:string; customerId?:string; invoice?:string; customer?:string; amount:number; date:string; method:string }
interface InvoiceBalance { id:string; order:Order; customerId:string; customerName:string; total:number; paid:number; outstanding:number }

const benchmarkPurchase={id:'PUR-1001',quantity:60,rate:45}
const openingMaterials: Material[] = [
  {id:'RM-001',name:'Flour',category:'Ingredient',qty:100,unit:'kg',reorder:30,cost:42},
  {id:'RM-002',name:'Cooking Oil',category:'Ingredient',qty:30,unit:'litre',reorder:10,cost:140},
  {id:'RM-003',name:'Salt and Spice Mix',category:'Ingredient',qty:5,unit:'kg',reorder:2,cost:200},
  {id:'RM-004',name:'200 g Pouch',category:'Packaging',qty:500,unit:'pieces',reorder:50,cost:2.5},
  {id:'RM-005',name:'Carton',category:'Packaging',qty:30,unit:'pieces',reorder:10,cost:15},
]
const initialMaterials: Material[] = openingMaterials.map(material=>material.name==='Flour'?{
  ...material,
  qty:material.qty+benchmarkPurchase.quantity,
  cost:(material.qty*material.cost+benchmarkPurchase.quantity*benchmarkPurchase.rate)/(material.qty+benchmarkPurchase.quantity),
}:{...material})
const initialCustomers: Customer[] = [
  {id:'CUST-001',name:'Retailer A',type:'Retailer',gstin:'33AAAAA0000A1Z5',state:'Tamil Nadu',phone:'+91 98765 43210'},
  {id:'CUST-002',name:'Distributor B',type:'Distributor',gstin:'29BBBBB0000B1Z5',state:'Karnataka',phone:'+91 98450 12345'},
]
const initialProducts: Product[] = [
  {id:'FG-001',name:'Murukku 200 g',category:'Snacks',pack:'200 g',price:50,hsn:'1904',gst:5,stock:50},
]
const initialOrders: Order[] = [
  {id:'ORD-1001',date:'27 Nov 2026',salesman:'Salesman A',customer:'Retailer A',customerType:'Retailer',product:'Murukku 200 g',qty:150,amount:7875,status:'Approved'},
  {id:'ORD-1002',date:'27 Nov 2026',salesman:'Salesman B',customer:'Distributor B',customerType:'Distributor',product:'Murukku 200 g',qty:120,amount:6300,status:'Submitted'},
]
const openingLedger: LedgerRow[]=openingMaterials.map(material=>({
  id:`OPEN-${material.id}`,date:'27 Nov 2026 07:00',item:material.name,type:'Opening Balance',source:'OPENING',
  inQty:material.qty,outQty:0,balance:material.qty,user:'System',
}))
const initialLedger: LedgerRow[] = [
  {id:'LED-001',date:'27 Nov 2026 08:00',item:'Flour',type:'Purchase Receipt',source:benchmarkPurchase.id,inQty:benchmarkPurchase.quantity,outQty:0,balance:openingMaterials[0].qty+benchmarkPurchase.quantity,user:'Factory Admin'},
  ...openingLedger,
]
const initialPayments: Payment[] = [
]

function nextLedgerId(rows:LedgerRow[],offset=0){
  const maxId=rows.reduce((max,row)=>{
    const match=/^LED-(\d+)$/.exec(row.id)
    return Math.max(max,match?Number(match[1]):0)
  },0)
  return `LED-${String(maxId+offset+1).padStart(3,'0')}`
}

function migrateRawMaterialLedger(rows:LedgerRow[]){
  const migrated=rows.map(row=>({...row}))
  for(const material of openingMaterials){
    const matches=migrated.filter(row=>row.type==='Opening Balance'&&row.item===material.name)
    if(matches.length){
      matches[0].inQty=material.qty
      matches[0].outQty=0
      for(const duplicate of matches.slice(1))migrated.splice(migrated.indexOf(duplicate),1)
    }else{
      const openingRow=openingLedger.find(row=>row.item===material.name)
      if(openingRow)migrated.push({...openingRow})
    }
  }
  const pouch=migrated.find(row=>row.type==='Production Issue'&&row.source==='PR-1001'&&row.item==='200 g Pouch')
  const goodOutput=migrated.filter(row=>row.type==='Production Receipt'&&row.source==='PR-1001').reduce((total,row)=>total+row.inQty,0)
  if(pouch&&goodOutput>0){
    const wasteRows=migrated.filter(row=>row.type==='Production Wastage'&&row.source==='PR-1001'&&row.item===pouch.item)
    const totalPouches=pouch.outQty+wasteRows.reduce((total,row)=>total+row.outQty,0)
    const wasted=Math.max(0,totalPouches-goodOutput)
    pouch.outQty=totalPouches-wasted
    for(const duplicate of wasteRows.slice(1))migrated.splice(migrated.indexOf(duplicate),1)
    if(wasted===0){
      for(const waste of wasteRows)migrated.splice(migrated.indexOf(waste),1)
    }else if(wasteRows.length){
      wasteRows[0].outQty=wasted
      wasteRows[0].inQty=0
    }else{
      const pouchIndex=migrated.indexOf(pouch)
      migrated.splice(pouchIndex,0,{id:nextLedgerId(migrated),date:pouch.date,item:pouch.item,type:'Production Wastage',source:pouch.source,inQty:0,outQty:wasted,balance:0,user:pouch.user})
    }
  }
  const balances=new Map(openingMaterials.map(material=>[material.name,material.qty]))
  for(const row of migrated.reverse()){
    if(row.type==='Opening Balance'){
      row.balance=row.inQty-row.outQty
      balances.set(row.item,row.balance)
    }else if(balances.has(row.item)){
      const balance=(balances.get(row.item)??0)+row.inQty-row.outQty
      row.balance=balance
      balances.set(row.item,balance)
    }
  }
  return migrated.reverse()
}

function getPaymentInvoiceId(payment:Payment){return payment.invoiceId??payment.invoice??''}
function getPaymentCustomerId(payment:Payment,customers:Customer[]){return payment.customerId??customers.find(customer=>customer.name===payment.customer)?.id??''}
function invoiceIdForOrder(order:Order){return `INV-${order.id.replace(/^ORD-/,'')}`}
function calculateInvoiceBalances(orders:Order[],customers:Customer[],payments:Payment[]):InvoiceBalance[]{
  return orders.filter(order=>order.status==='Invoiced').map(order=>{
    const customer=customers.find(item=>item.name===order.customer)
    const id=invoiceIdForOrder(order)
    const paid=payments.filter(payment=>getPaymentInvoiceId(payment)===id&&getPaymentCustomerId(payment,customers)===(customer?.id??'')).reduce((total,payment)=>total+payment.amount,0)
    return {id,order,customerId:customer?.id??'',customerName:order.customer,total:order.amount,paid,outstanding:Math.max(0,order.amount-paid)}
  })
}
function calculateCustomerOutstanding(customerId:string,invoices:InvoiceBalance[]){return invoices.filter(invoice=>invoice.customerId===customerId).reduce((total,invoice)=>total+invoice.outstanding,0)}

interface AppState {
  role: Role|null; setRole:(r:Role|null)=>void
  userName:string; setUserName:(v:string)=>void
  materials:Material[]; setMaterials:(v:Material[])=>void
  customers:Customer[]; setCustomers:(v:Customer[])=>void
  products:Product[]; setProducts:(v:Product[])=>void
  orders:Order[]; setOrders:(v:Order[])=>void
  ledger:LedgerRow[]; setLedger:(v:LedgerRow[])=>void
  payments:Payment[]; setPayments:(v:Payment[])=>void
  toast:string; notify:(v:string)=>void
}
const AppContext=createContext<AppState|null>(null)
function useApp(){const v=useContext(AppContext); if(!v) throw new Error('App context missing'); return v}

function usePersistentState<T>(key:string,initialValue:T,migrate?:(value:T)=>T){
  const [value,setValue]=useState<T>(()=>{
    const stored=window.localStorage.getItem(key)
    if(stored===null)return initialValue
    try{
      const restored=JSON.parse(stored) as T
      return migrate?migrate(restored):restored
    }
    catch(error){console.error(`Unable to restore FactoryFlow state for ${key}.`,error);return initialValue}
  })
  useEffect(()=>{window.localStorage.setItem(key,JSON.stringify(value))},[key,value])
  return [value,setValue] as const
}

function AppProvider({children}:{children:ReactNode}){
  const [role,setRole]=useState<Role|null>(null)
  const [userName,setUserName]=useState('')
  const [materials,setMaterials]=usePersistentState('factoryflow.v1.materials',initialMaterials)
  const [customers,setCustomers]=usePersistentState('factoryflow.v1.customers',initialCustomers)
  const [products,setProducts]=usePersistentState('factoryflow.v1.products',initialProducts)
  const [orders,setOrders]=usePersistentState('factoryflow.v1.orders',initialOrders)
  const [ledger,setLedger]=usePersistentState('factoryflow.v1.ledger',initialLedger,migrateRawMaterialLedger)
  const [payments,setPayments]=usePersistentState('factoryflow.v1.payments',initialPayments)
  const [toast,setToast]=useState('')
  const notify=(v:string)=>{setToast(v); window.setTimeout(()=>setToast(''),3000)}
  const value={role,setRole,userName,setUserName,materials,setMaterials,customers,setCustomers,products,setProducts,orders,setOrders,ledger,setLedger,payments,setPayments,toast,notify}
  return <AppContext.Provider value={value}>{children}{toast&&<div className="toast"><Check size={16}/>{toast}</div>}</AppContext.Provider>
}

const navItems:{to:string;label:string;icon:typeof LayoutDashboard;permission:Permission|Permission[]}[]=[
  {to:'/dashboard',label:'Overview',icon:LayoutDashboard,permission:'dashboard'},
  {to:'/orders',label:'Sales & Orders',icon:ShoppingCart,permission:'orders.view'},
  {to:'/customers',label:'Customers',icon:Users,permission:'customers.view'},
  {to:'/products',label:'Products',icon:Package,permission:'products.view'},
  {to:'/bom',label:'Bill of Materials',icon:ClipboardList,permission:'bom.view'},
  {to:'/production',label:'Production',icon:Factory,permission:'production.view'},
  {to:'/raw-inventory',label:'Raw Material',icon:Boxes,permission:'inventory.view'},
  {to:'/finished-goods',label:'Finished Goods',icon:PackageCheck,permission:'finishedGoods.view'},
  {to:'/ledger',label:'Stock Ledger',icon:Scale,permission:'ledger.view'},
  {to:'/purchases',label:'Purchases',icon:Truck,permission:'purchases.view'},
  {to:'/cost',label:'Cost Analysis',icon:BarChart3,permission:'cost.view'},
  {to:'/invoices',label:'GST & Invoices',icon:ReceiptText,permission:'invoices.view'},
  {to:'/payments',label:'Payments',icon:WalletCards,permission:'payments.view'},
  {to:'/reports',label:'Reports & Audit',icon:FileText,permission:['reports.sales','reports.gst','reports.production','reports.cost','reports.owner']},
  {to:'/users',label:'User Management',icon:Users,permission:'users.manage'},
  {to:'/settings',label:'Settings',icon:Settings,permission:'settings.manage'},
] as const

function Login(){
  const {setRole,setUserName,notify}=useApp(); const nav=useNavigate()
  const [email,setEmail]=useState('admin@factoryflow.demo'); const [password,setPassword]=useState('demo123'); const [show,setShow]=useState(false)
  const [error,setError]=useState('')
  const login=(account:typeof demoAccounts[number])=>{
    setRole(account.role);setUserName(account.name);notify(`Welcome, ${account.name}`);nav(roleHome[account.role])
  }
  const submit=(e:React.FormEvent)=>{e.preventDefault(); if(!email.includes('@')||password.length<6){setError('Enter a valid email and password of at least 6 characters.');return}
    const account=demoAccounts.find(item=>item.email===email.trim().toLowerCase()&&item.password===password)
    if(!account){setError('Email or password is not a valid demo account. Use one of the accounts below.');return}
    setError('');login(account)
  }
  return <div className="login-page">
    <div className="login-brand"><div className="brand-mark"><Factory size={27}/></div><div><strong>FactoryFlow</strong><span>Smart Manufacturing ERP</span></div></div>
    <div className="login-card">
      <h1>Welcome back</h1><p>Sign in to access your factory workspace</p>
      <form onSubmit={submit}>
        {error&&<div className="form-error"><AlertTriangle size={16}/>{error}</div>}
        <label>Email address</label><input value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@company.com"/>
        <label>Password</label><div className="password"><input type={show?'text':'password'} value={password} onChange={e=>setPassword(e.target.value)}/><button type="button" onClick={()=>setShow(!show)}>{show?<EyeOff size={18}/>:<Eye size={18}/>}</button></div>
        <div className="login-options"><label><input type="checkbox"/> Remember me</label><span>Forgot password?</span></div>
        <button className="btn primary login-button">Sign in</button>
      </form>
      <div className="demo-logins"><span>Demo accounts · password demo123</span><div>{demoAccounts.map(account=><button key={account.email} onClick={()=>{setEmail(account.email);setPassword(account.password);login(account)}}>{account.role}</button>)}</div></div>
    </div>
  </div>
}

function Protected(){const {role}=useApp(); return role?<Layout/>:<Navigate to="/login"/>}
function ProtectedPage({permission,children}:{permission:Permission|Permission[];children:ReactNode}){
  const {role}=useApp()
  const required=Array.isArray(permission)?permission:[permission]
  return required.some(item=>hasPermission(role,item))?children:<Navigate to="/dashboard" replace/>
}
function Layout(){
  const {role,setRole,userName,setUserName}=useApp(); const loc=useLocation(); const nav=useNavigate()
  const [collapsed,setCollapsed]=useState(false); const [mobile,setMobile]=useState(false)
  const [profileOpen,setProfileOpen]=useState(false)
  const title=navItems.find(n=>loc.pathname.startsWith(n.to))?.label||'Overview'
  const allowed=navItems.filter(n=>Array.isArray(n.permission)?n.permission.some(p=>hasPermission(role,p)):hasPermission(role,n.permission))
  const logout=()=>{setRole(null);setUserName('');setProfileOpen(false);nav('/login')}
  return <div className={`app-shell ${collapsed?'collapsed':''}`}>
    <aside className={`sidebar ${mobile?'open':''}`}>
      <div className="sidebar-brand"><div className="brand-mark"><Factory size={23}/></div>{!collapsed&&<div><strong>FactoryFlow</strong><span>Smart ERP</span></div>}<button className="mobile-close" onClick={()=>setMobile(false)}><X/></button></div>
      <nav>{allowed.map(item=>{const Icon=item.icon;return <NavLink key={item.to} to={item.to} className={({isActive})=>isActive?'active':''} title={collapsed?item.label:''} onClick={()=>setMobile(false)}><Icon size={19}/><span>{item.label}</span></NavLink>})}</nav>
      <button className="collapse" onClick={()=>setCollapsed(!collapsed)}><ChevronDown size={17}/><span>Collapse</span></button>
    </aside>
    {mobile&&<div className="backdrop" onClick={()=>setMobile(false)}/>}
    <main>
      <header className="topbar"><button className="menu" onClick={()=>setMobile(true)}><Menu/></button><div className="page-title"><span>Workspace / {role}</span><h2>{title}</h2></div>
        <div className="top-actions"><div className="search"><Search size={17}/><input placeholder="Search anything"/></div><button className="icon-button"><Bell size={19}/><i/></button><div className="profile-menu"><button className="profile" onClick={()=>setProfileOpen(!profileOpen)} aria-expanded={profileOpen}><div className="avatar">{userName.slice(0,1)||'U'}</div><div><strong>{userName}</strong><span>{role}</span></div><ChevronDown size={15}/></button>{profileOpen&&<div className="profile-dropdown"><strong>{userName}</strong><span>{role}</span><button onClick={logout}><LogOut size={15}/> Sign out</button></div>}</div><button className="logout" aria-label="Logout" onClick={logout}><LogOut size={18}/></button></div>
      </header>
      <div className="content"><Routes>
        <Route path="/dashboard" element={<ProtectedPage permission="dashboard"><Dashboard/></ProtectedPage>}/>
        <Route path="/orders" element={<ProtectedPage permission="orders.view"><Orders/></ProtectedPage>}/>
        <Route path="/customers" element={<ProtectedPage permission="customers.view"><Customers/></ProtectedPage>}/>
        <Route path="/products" element={<ProtectedPage permission="products.view"><Products/></ProtectedPage>}/>
        <Route path="/bom" element={<ProtectedPage permission="bom.view"><BOM/></ProtectedPage>}/>
        <Route path="/production" element={<ProtectedPage permission="production.view"><Production/></ProtectedPage>}/>
        <Route path="/raw-inventory" element={<ProtectedPage permission="inventory.view"><RawInventory/></ProtectedPage>}/>
        <Route path="/finished-goods" element={<ProtectedPage permission="finishedGoods.view"><FinishedGoods/></ProtectedPage>}/>
        <Route path="/ledger" element={<ProtectedPage permission="ledger.view"><StockLedger/></ProtectedPage>}/>
        <Route path="/purchases" element={<ProtectedPage permission="purchases.view"><Purchases/></ProtectedPage>}/>
        <Route path="/cost" element={<ProtectedPage permission="cost.view"><CostAnalysis/></ProtectedPage>}/>
        <Route path="/invoices" element={<ProtectedPage permission="invoices.view"><Invoices/></ProtectedPage>}/>
        <Route path="/payments" element={<ProtectedPage permission="payments.view"><Payments/></ProtectedPage>}/>
        <Route path="/reports" element={<ProtectedPage permission={['reports.sales','reports.gst','reports.production','reports.cost','reports.owner']}><Reports/></ProtectedPage>}/>
        <Route path="/users" element={<ProtectedPage permission="users.manage"><SimplePage title="User Management"/></ProtectedPage>}/>
        <Route path="/settings" element={<ProtectedPage permission="settings.manage"><SimplePage title="Settings"/></ProtectedPage>}/>
        <Route path="*" element={<Navigate to={roleHome[role!]||'/dashboard'} replace/>}/>
      </Routes></div>
    </main>
  </div>
}

const money=(n:number)=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',maximumFractionDigits:2}).format(n)

function PageHeader({title,action}:{title:string;action?:ReactNode}){return <div className="page-header"><div><h1>{title}</h1><p>FactoryFlow demo workspace</p></div>{action}</div>}
function Kpi({icon,title,value,detail,warning=false}:{icon:ReactNode;title:string;value:string;detail:string;warning?:boolean}){return <div className="kpi"><div className={`kpi-icon ${warning?'warning':''}`}>{icon}</div><div><span>{title}</span><strong>{value}</strong><small className={warning?'danger-text':''}>{detail}</small></div></div>}

function Dashboard(){
  const {role}=useApp()
  if(role==='Salesman')return <SalesmanDashboard/>
  if(role==='Factory Admin')return <FactoryAdminDashboard/>
  if(role==='Production Supervisor')return <ProductionDashboard/>
  if(role==='Accountant/Auditor')return <AccountantDashboard/>
  return <OwnerDashboard/>
}

function SalesmanDashboard(){
  const {orders,userName}=useApp()
  const own=orders.filter(order=>order.salesman===userName)
  const sales=own.filter(order=>order.status==='Dispatched'||order.status==='Invoiced').reduce((sum,order)=>sum+order.amount,0)
  const pending=own.filter(order=>order.status==='Submitted').length
  const dispatched=own.filter(order=>order.status==='Dispatched').length
  return <>
    <PageHeader title={`Sales performance · ${userName}`} action={<NavLink className="btn primary" to="/orders"><Plus size={17}/> Create order</NavLink>}/>
    <div className="sync-status"><span/> Online demo · offline order sync is not enabled</div>
    <div className="kpi-grid four"><Kpi icon={<CircleDollarSign/>} title="My Sales" value={money(sales)} detail="Dispatched orders"/><Kpi icon={<ShoppingCart/>} title="My Orders" value={String(own.length)} detail="Assigned to you"/><Kpi icon={<ClipboardList/>} title="Pending Approval" value={String(pending)} detail="Awaiting factory admin"/><Kpi icon={<Truck/>} title="Dispatch Status" value={String(dispatched)} detail="Orders dispatched"/></div>
    <div className="panel"><div className="panel-head"><div><h3>My recent orders</h3><p>Your orders and approval status only</p></div></div><Table headers={['Order ID','Date','Customer','Product','Quantity','Order Total','Status']}>{own.map(order=><tr key={order.id}><td><strong>{order.id}</strong></td><td>{order.date}</td><td>{order.customer}</td><td>{order.product}</td><td>{order.qty}</td><td>{money(order.amount)}</td><td><StatusBadge status={order.status}/></td></tr>)}</Table></div>
  </>
}

function FactoryAdminDashboard(){
  const {orders,materials,customers,payments}=useApp()
  const receivables=calculateInvoiceBalances(orders,customers,payments).reduce((total,invoice)=>total+invoice.outstanding,0)
  const pending=orders.filter(order=>order.status==='Submitted')
  const dispatched=orders.filter(order=>order.status==='Dispatched')
  const low=materials.filter(material=>material.qty<=material.reorder)
  return <>
    <PageHeader title="Factory operations" action={<NavLink className="btn primary" to="/orders">Review orders</NavLink>}/>
    <div className="kpi-grid four"><Kpi icon={<ClipboardList/>} title="Pending Orders" value={String(pending.length)} detail="Need approval" warning={pending.length>0}/><Kpi icon={<Truck/>} title="Dispatches" value={String(dispatched.length)} detail="Completed orders"/><Kpi icon={<Boxes/>} title="Stock Alerts" value={String(low.length)} detail={low.length?'Reorder attention':'Stock levels normal'} warning={low.length>0}/><Kpi icon={<WalletCards/>} title="Receivables" value={money(receivables)} detail="Open customer balances"/></div>
    <div className="bottom-grid"><div className="panel"><div className="panel-head"><div><h3>Orders requiring review</h3><p>Approve or reject submitted orders</p></div><NavLink className="text-button" to="/orders">All orders</NavLink></div>{pending.length?pending.map(order=><div className="list-row" key={order.id}><div className="row-icon"><ShoppingCart size={17}/></div><div><strong>{order.id} · {order.customer}</strong><span>{order.qty} packets · {order.date}</span></div><StatusBadge status={order.status}/></div>):<p className="muted">No pending orders.</p>}</div><div className="panel"><div className="panel-head"><h3>Inventory alerts</h3></div>{low.length?low.map(material=><AlertBox key={material.id} type="danger" title={material.name} text={`${material.qty} ${material.unit} remaining`}/>):<p className="muted">No items below reorder level.</p>}</div></div>
    <div className="panel"><div className="panel-head"><h3>Recent dispatches</h3></div><Table headers={['Order','Customer','Quantity','Value','Status']}>{dispatched.map(order=><tr key={order.id}><td>{order.id}</td><td>{order.customer}</td><td>{order.qty}</td><td>{money(order.amount)}</td><td><StatusBadge status={order.status}/></td></tr>)}</Table></div>
  </>
}

function ProductionDashboard(){
  const {materials,products,ledger}=useApp()
  const goodOutput=ledger.filter(row=>row.type==='Production Receipt'&&row.source==='PR-1001').reduce((total,row)=>total+row.inQty,0)
  const completed=goodOutput>0
  return <>
    <PageHeader title="Production floor" action={<NavLink className="btn primary" to="/production"><Factory size={16}/> Open production runs</NavLink>}/>
    <div className="kpi-grid four"><Kpi icon={<ClipboardList/>} title="Planned Batch" value="200 packets" detail="Murukku 200 g · PR-1001"/><Kpi icon={<PackageCheck/>} title="Actual Good Output" value={`${goodOutput} packets`} detail={completed?'-6% yield variance':'Awaiting production completion'} warning={!completed}/><Kpi icon={<Boxes/>} title="Raw Materials" value={`${materials.length} items`} detail="Availability overview"/><Kpi icon={<Factory/>} title="Production Status" value={completed?'Completed':'Planned'} detail="Benchmark production run"/></div>
    <div className="production-grid"><div className="panel"><div className="panel-head"><h3>Material availability</h3><NavLink className="text-button" to="/raw-inventory">Inventory</NavLink></div><Table headers={['Material','Available','Unit','Reorder level','Status']}>{materials.map(material=><tr key={material.id}><td>{material.name}</td><td><b>{material.qty}</b></td><td>{material.unit}</td><td>{material.reorder}</td><td><StatusBadge status={material.qty>material.reorder?'Available':'Low'}/></td></tr>)}</Table></div><div className="panel"><div className="panel-head"><h3>Production performance</h3></div>{completed?<><AlertBox type="warning" title="Yield variance: -6%" text={`${goodOutput} good packets from planned 200.`}/><AlertBox type="warning" title="Oil variance: +5%" text="10.5 L actual against 10 L planned."/></>:<p className="muted">Production run PR-1001 is ready to complete.</p>}<div className="margin"><span>Finished goods available</span><strong>{products[0]?.stock||0} packets</strong></div><NavLink className="btn ghost" to="/bom">View standard BOM</NavLink></div></div>
  </>
}

function AccountantDashboard(){
  const {orders,customers,payments}=useApp()
  const invoiced=orders.filter(order=>order.status==='Dispatched'||order.status==='Invoiced')
  const sales=invoiced.reduce((sum,order)=>sum+order.amount,0)
  const taxable=invoiced.reduce((sum,order)=>sum+order.qty*50,0)
  const receivables=calculateInvoiceBalances(orders,customers,payments).reduce((total,invoice)=>total+invoice.outstanding,0)
  return <>
    <PageHeader title="Finance & audit overview" action={<NavLink className="btn primary" to="/reports">Open reports</NavLink>}/>
    <div className="readonly-note"><Eye size={16}/> Read-only access · sales, purchases, GST, costing, ledger and audit records</div>
    <div className="kpi-grid four"><Kpi icon={<CircleDollarSign/>} title="Invoiced Sales" value={money(sales)} detail="Dispatched / invoiced"/><Kpi icon={<ReceiptText/>} title="Taxable Value" value={money(taxable)} detail="Before GST"/><Kpi icon={<WalletCards/>} title="Outstanding" value={money(receivables)} detail="Receivables"/><Kpi icon={<FileText/>} title="GST on Benchmark Invoice" value="₹375" detail="CGST + SGST"/></div>
    <div className="bottom-grid"><div className="panel"><div className="panel-head"><h3>Sales register overview</h3></div><Table headers={['Order','Customer','Taxable value','GST total','Invoice total']}>{invoiced.map(order=><tr key={order.id}><td>{order.id}</td><td>{order.customer}</td><td>{money(order.qty*50)}</td><td>{money(order.amount-order.qty*50)}</td><td><b>{money(order.amount)}</b></td></tr>)}</Table></div><div className="panel"><div className="panel-head"><h3>Audit reports</h3></div><NavLink className="report-card" to="/reports"><div className="report-icon blue"><FileText size={20}/></div><div><strong>GST and receivables</strong><span>Open registered reports</span></div></NavLink><NavLink className="report-card" to="/ledger"><div className="report-icon"><Scale size={20}/></div><div><strong>Stock ledger & audit trail</strong><span>Read-only transaction history</span></div></NavLink></div></div>
  </>
}

function OwnerDashboard(){ 
  const {products,materials,orders,customers,payments}=useApp()
  const dispatched=orders.filter(order=>order.status==='Dispatched'||order.status==='Invoiced')
  const revenue=dispatched.reduce((sum,order)=>sum+order.amount,0)
  const taxable=dispatched.reduce((sum,order)=>sum+order.qty*50,0)
  const receivables=calculateInvoiceBalances(orders,customers,payments).reduce((total,invoice)=>total+invoice.outstanding,0)
  const productionCost=5855
  const grossProfit=taxable-(productionCost/188)*dispatched.reduce((sum,order)=>sum+order.qty,0)
  const sales=[{m:'Jun',v:42},{m:'Jul',v:55},{m:'Aug',v:48},{m:'Sep',v:67},{m:'Oct',v:62},{m:'Nov',v:78}]
  const prod=[{m:'Jun',production:38,sales:42},{m:'Jul',production:48,sales:55},{m:'Aug',production:52,sales:48},{m:'Sep',production:58,sales:67},{m:'Oct',production:64,sales:62},{m:'Nov',production:188,sales:150}]
  const pie=[{name:'Murukku',value:150},{name:'Other',value:50}]
  return <>
    <PageHeader title="Executive overview" action={<NavLink className="btn primary" to="/reports">Owner reports</NavLink>}/>
    <div className="kpi-grid four">
      <Kpi icon={<ShoppingCart/>} title="Total Orders" value={String(orders.length)} detail={`${orders.filter(o=>o.status==='Submitted').length} awaiting review`}/>
      <Kpi icon={<CircleDollarSign/>} title="Total Revenue" value={money(revenue)} detail="Dispatched, incl. GST"/>
      <Kpi icon={<CircleDollarSign/>} title="Estimated Gross Profit" value={money(grossProfit)} detail="Demo production-cost basis"/>
      <Kpi icon={<PackageCheck/>} title="Finished Goods" value={`${products[0]?.stock||0}`} detail="Murukku packets"/>
      <Kpi icon={<Boxes/>} title="Raw Materials" value={`${materials.length} items`} detail="Across ingredients & packaging"/>
      <Kpi icon={<ClipboardList/>} title="Production Output" value="188 packets" detail="94% of planned batch"/>
      <Kpi icon={<Scale/>} title="Production Cost" value={money(productionCost)} detail="₹30.77 per good packet"/>
      <Kpi icon={<ReceiptText/>} title="GST Summary" value={money(revenue-taxable)} detail="Benchmark invoice tax"/>
      <Kpi icon={<WalletCards/>} title="Outstanding" value={money(receivables)} detail="Open customer balances" warning/>
    </div>
    <div className="charts-grid">
      <div className="panel chart-large"><div className="panel-head"><div><h3>Monthly Sales Overview</h3><p>Sales value in ₹ thousands</p></div><button className="btn ghost">This year <ChevronDown size={14}/></button></div><ResponsiveContainer width="100%" height={240}><BarChart data={sales}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="m"/><YAxis/><Tooltip/><Bar dataKey="v" fill="#2563EB" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></div>
      <div className="panel"><div className="panel-head"><div><h3>Product-wise Sales</h3><p>November dispatches</p></div></div><ResponsiveContainer width="100%" height={240}><PieChart><Pie data={pie} dataKey="value" innerRadius={58} outerRadius={82} paddingAngle={3}>{pie.map((_,i)=><Cell key={i} fill={i?'#CBD5E1':'#2563EB'}/>)}</Pie><Tooltip/></PieChart></ResponsiveContainer></div>
    </div>
    <div className="charts-grid">
      <div className="panel chart-large"><div className="panel-head"><div><h3>Production vs Sales</h3><p>Packets</p></div></div><ResponsiveContainer width="100%" height={220}><LineChart data={prod}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="m"/><YAxis/><Tooltip/><Legend/><Line type="monotone" dataKey="production" stroke="#2563EB" strokeWidth={3}/><Line type="monotone" dataKey="sales" stroke="#16A34A" strokeWidth={3}/></LineChart></ResponsiveContainer></div>
      <div className="panel"><div className="panel-head"><div><h3>Production Alerts</h3><p>Benchmark variance</p></div></div><AlertBox type="warning" title="Yield variance: -6%" text="Actual output 188 vs expected 200"/><AlertBox type="warning" title="Oil variance: +5%" text="Consumed 10.5 L vs planned 10 L"/></div>
    </div>
    <div className="bottom-grid">
      <div className="panel"><div className="panel-head"><div><h3>Recent Business Activity</h3></div><NavLink className="text-button" to="/ledger">Audit trail</NavLink></div>{orders.slice(0,4).map(o=><div className="list-row" key={o.id}><div className="row-icon"><ShoppingCart size={17}/></div><div><strong>{o.id} · {o.customer}</strong><span>{o.qty} packets · {o.date}</span></div><b>{money(o.amount)}</b><StatusBadge status={o.status}/></div>)}</div>
      <div className="panel"><div className="panel-head"><div><h3>Low Stock Alerts</h3></div></div>{materials.filter(m=>m.qty<=m.reorder).length?materials.filter(m=>m.qty<=m.reorder).map(m=><AlertBox key={m.id} type="danger" title={m.name} text={`Only ${m.qty} ${m.unit} remaining`}/>):<p className="muted">No critical raw material shortages.</p>}</div>
    </div>
  </>
}

function StatusBadge({status}:{status:Status|string}){return <span className={`badge ${status.toLowerCase()}`}>{status}</span>}
function AlertBox({type,title,text}:{type:'warning'|'danger';title:string;text:string}){return <div className={`alert ${type}`}><AlertTriangle size={17}/><div><strong>{title}</strong><span>{text}</span></div></div>}
function Table({headers,children}:{headers:string[];children:ReactNode}){return <div className="table-wrap"><table><thead><tr>{headers.map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{children}</tbody></table></div>}

function Orders(){
  const {orders,setOrders,products,setProducts,customers,notify,role,userName,ledger,setLedger}=useApp(); const [query,setQuery]=useState(''); const [status,setStatus]=useState('All'); const [modal,setModal]=useState(false)
  const ownOrders=role==='Salesman'?orders.filter(order=>order.salesman===userName):orders
  const permittedCustomers=role==='Salesman'?customers.filter(c=>ownOrders.some(order=>order.customer===c.name)):customers
  const [customer,setCustomer]=useState(permittedCustomers[0]?.name||''); const [qty,setQty]=useState(150)
  const product=products[0]; const subtotal=qty*product.price; const gst=subtotal*product.gst/100
  const filtered=ownOrders.filter(o=>(status==='All'||o.status===status)&&`${o.id} ${o.customer} ${o.product}`.toLowerCase().includes(query.toLowerCase()))
  const update=(id:string,s:Status)=>{const o=orders.find(x=>x.id===id); if(!o)return
    if(s==='Dispatched'){
      const orderProduct=products.find(item=>item.name===o.product)
      if(o.status!=='Approved'){notify('Only approved orders can be dispatched.');return}
      if(ledger.some(row=>row.type==='Sales Dispatch'&&row.source===o.id)){notify(`Order ${o.id} has already been dispatched.`);return}
      if(!orderProduct){notify(`Product ${o.product} was not found in inventory.`);return}
      if(o.qty>orderProduct.stock){notify('Insufficient finished goods stock.');return}
      const closing=orderProduct.stock-o.qty
      setOrders(orders.map(x=>x.id===id?{...x,status:s}:x))
      setProducts(products.map(p=>p.name===o.product?{...p,stock:p.stock-o.qty}:p))
      setLedger([{id:`LED-${ledger.length+1}`,date:'27 Nov 2026 12:30',item:o.product,type:'Sales Dispatch',source:o.id,inQty:0,outQty:o.qty,balance:closing,user:'Factory Admin'},...ledger])
      notify(`Order ${o.id} updated to ${s}`)
      return
    }
    setOrders(orders.map(x=>x.id===id?{...x,status:s}:x))
    notify(`Order ${o.id} updated to ${s}`)
  }
  const create=()=>{if(!hasPermission(role,'orders.create'))return; const c=permittedCustomers.find(x=>x.name===customer); setOrders([...orders,{id:`ORD-${1001+orders.length}`,date:'27 Nov 2026',salesman:userName,customer,customerType:c?.type||'Retailer',product:product.name,qty,amount:subtotal+gst,status:'Submitted'}]);setModal(false);notify(qty>product.stock?'Order submitted with a stock shortage warning.':'Order submitted')}
  return <>
    <PageHeader title="Sales & Orders" action={hasPermission(role,'orders.create')?<button className="btn primary" onClick={()=>setModal(true)}><Plus size={17}/> New order</button>:undefined}/>
    <div className="toolbar"><div className="search table-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search orders"/></div><select value={status} onChange={e=>setStatus(e.target.value)}><option>All</option>{['Submitted','Approved','Rejected','Invoiced','Dispatched'].map(s=><option key={s}>{s}</option>)}</select></div>
    <div className="panel"><Table headers={['Order ID','Date','Salesman','Customer','Product','Quantity','Amount','Status','Actions']}>{filtered.map(o=><tr key={o.id}><td><strong>{o.id}</strong></td><td>{o.date}</td><td>{o.salesman}</td><td><strong>{o.customer}</strong><small>{o.customerType}</small></td><td>{o.product}</td><td><b>{o.qty}</b>{o.status!=='Dispatched'&&o.qty>product.stock&&<small className="danger-text">Short by {o.qty-product.stock}</small>}</td><td><b>{money(o.amount)}</b></td><td><StatusBadge status={o.status}/></td><td><div className="row-actions">{o.status==='Submitted'&&hasPermission(role,'orders.approve')&&<><button className="icon-button green" title="Approve" onClick={()=>update(o.id,'Approved')}><Check size={16}/></button><button className="icon-button red" title="Reject" onClick={()=>update(o.id,'Rejected')}><X size={16}/></button></>}{o.status==='Approved'&&hasPermission(role,'orders.approve')&&<button className="btn small" onClick={()=>update(o.id,'Dispatched')}>Dispatch</button>}</div></td></tr>)}</Table></div>
    {modal&&<Modal title="Create sales order" onClose={()=>setModal(false)}><div className="form-grid"><label>Customer<select value={customer} onChange={e=>setCustomer(e.target.value)}>{permittedCustomers.map(c=><option key={c.id}>{c.name}</option>)}</select></label><label>Product<select><option>{product.name}</option></select></label><label>Quantity<input type="number" min="1" value={qty} onChange={e=>setQty(Number(e.target.value))}/></label><label>Unit price<input value={money(product.price)} readOnly/></label></div>{qty>product.stock&&<div className="form-error"><AlertTriangle size={16}/>Insufficient finished goods stock.</div>}<div className="total-box"><span>Subtotal <b>{money(subtotal)}</b></span><span>GST ({product.gst}%) <b>{money(gst)}</b></span><span className="grand">Total <b>{money(subtotal+gst)}</b></span></div><button className="btn primary" onClick={create}>Submit order</button></Modal>}
  </>
}

function Customers(){
  const {customers,setCustomers,notify,role,userName,orders,payments}=useApp(); const [query,setQuery]=useState(''); const [modal,setModal]=useState(false)
  const [name,setName]=useState(''); const [type,setType]=useState<'Retailer'|'Distributor'>('Retailer')
  const visibleCustomers=role==='Salesman'?customers.filter(c=>orders.some(o=>o.salesman===userName&&o.customer===c.name)):customers
  const invoiceBalances=calculateInvoiceBalances(orders,customers,payments)
  const add=()=>{if(!name.trim())return;setCustomers([...customers,{id:`CUST-${customers.length+1}`,name,type,gstin:'33NEWIN0000A1Z5',state:'Tamil Nadu',phone:'-'}]);setName('');setModal(false);notify('Customer added')}
  return <><PageHeader title="Customers" action={hasPermission(role,'customers.manage')?<button className="btn primary" onClick={()=>setModal(true)}><Plus size={17}/> Add customer</button>:undefined}/><div className="toolbar"><div className="search table-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search customers"/></div></div><div className="panel"><Table headers={role==='Salesman'?['Customer ID','Customer Name','Type','State','Phone']:['Customer ID','Customer Name','Type','GSTIN','State','Phone','Outstanding','Actions']}>{visibleCustomers.filter(c=>c.name.toLowerCase().includes(query.toLowerCase())).map(c=>{const outstanding=calculateCustomerOutstanding(c.id,invoiceBalances);return <tr key={c.id}><td>{c.id}</td><td><strong>{c.name}</strong></td><td>{c.type}</td>{role!=='Salesman'&&<td>{c.gstin}</td>}<td>{c.state}</td><td>{c.phone}</td>{role!=='Salesman'&&<><td><b className={outstanding?'danger-text':''}>{money(outstanding)}</b></td><td><button className="btn ghost small">View</button></td></>}</tr>})}</Table></div>{modal&&hasPermission(role,'customers.manage')&&<Modal title="Add customer" onClose={()=>setModal(false)}><div className="form-grid"><label>Name<input value={name} onChange={e=>setName(e.target.value)}/></label><label>Type<select value={type} onChange={e=>setType(e.target.value as 'Retailer'|'Distributor')}><option>Retailer</option><option>Distributor</option></select></label></div><button className="btn primary" onClick={add}>Add customer</button></Modal>}</>
}

function Modal({title,onClose,children}:{title:string;onClose:()=>void;children:ReactNode}){return <div className="modal-backdrop"><div className="modal"><div className="modal-head"><h3>{title}</h3><button className="icon-button" onClick={onClose}><X size={18}/></button></div><div className="modal-body">{children}</div></div></div>}

function Products(){const {products,role}=useApp();const [query,setQuery]=useState('');return <><PageHeader title="Products" action={hasPermission(role,'products.manage')?<button className="btn primary"><Plus size={17}/> Add product</button>:undefined}/><div className="toolbar"><div className="search table-search"><Search size={17}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder="Search products"/></div></div><div className="panel"><Table headers={['Product ID','Product Name','Category','Pack Size','Selling Price','HSN','GST','Stock','Status']}>{products.filter(p=>p.name.toLowerCase().includes(query.toLowerCase())).map(p=><tr key={p.id}><td>{p.id}</td><td><strong>{p.name}</strong></td><td>{p.category}</td><td>{p.pack}</td><td>{money(p.price)}</td><td>{p.hsn}</td><td>{p.gst}%</td><td>{p.stock}</td><td><StatusBadge status={p.stock>50?'Active':'Low Stock'}/></td></tr>)}</Table></div></>}

function BOM(){const {role}=useApp();const rows=[['Flour','40','kg','₹45','₹1,800'],['Cooking Oil','10','litre','₹140','₹1,400'],['Salt and Spice Mix','1.2','kg','₹200','₹240'],['200 g Pouch','200','pieces','₹2.50','₹500'],['Carton','10','pieces','₹15','₹150']];return <><PageHeader title="Bill of Materials" action={hasPermission(role,'bom.manage')?<button className="btn primary"><Plus size={17}/> Edit BOM</button>:undefined}/><div className="kpi-grid four"><Kpi icon={<Package/>} title="Expected Batch Output" value="200 packets" detail="Murukku 200 g"/><Kpi icon={<CircleDollarSign/>} title="Total Material Cost" value="₹4,090" detail="Per batch"/><Kpi icon={<Scale/>} title="Cost per Packet" value="₹20.45" detail="Materials only"/><Kpi icon={<AlertTriangle/>} title="Tolerance" value="3%" detail="Variance threshold"/></div><div className="panel"><div className="panel-head"><div><h3>Murukku 200 g · Standard Recipe</h3><p>Batch BOM-PRD-001</p></div></div><Table headers={['Raw Material','Required','Unit','Standard Rate','Total Cost']}>{rows.map(r=><tr key={r[0]}>{r.map(v=><td key={v}>{v}</td>)}</tr>)}</Table></div></>}

function Production(){
  const {materials,setMaterials,products,setProducts,ledger,setLedger,notify,role}=useApp();const [actual,setActual]=useState(188);const [labour,setLabour]=useState(1200);const [overhead,setOverhead]=useState(600)
  const [usage,setUsage]=useState({flour:40,oil:10.5,spice:1.2,pouches:194,cartons:9})
  const actualMaterialUse=[{name:'Flour',quantity:usage.flour},{name:'Cooking Oil',quantity:usage.oil},{name:'Salt and Spice Mix',quantity:usage.spice},{name:'200 g Pouch',quantity:usage.pouches},{name:'Carton',quantity:usage.cartons}]
  const materialCost=actualMaterialUse.reduce((total,use)=>total+use.quantity*(materials.find(material=>material.name===use.name)?.cost??0),0)
  const cost=materialCost+labour+overhead; const costPacket=cost/(actual>0?actual:1)
  const productionReceived=ledger.filter(row=>row.source==='PR-1001'&&row.type==='Production Receipt').reduce((total,row)=>total+row.inQty,0)
  const dispatched=ledger.filter(row=>row.type==='Sales Dispatch'&&row.item==='Murukku 200 g').reduce((total,row)=>total+row.outQty,0)
  const finishedStock=products.find(product=>product.name==='Murukku 200 g')?.stock??0
  const openingStock=finishedStock-productionReceived+dispatched
  const save=()=>{
    if(!hasPermission(role,'production.manage'))return
    if(ledger.some(row=>row.source==='PR-1001')){notify('Benchmark production PR-1001 is already recorded; inventory was not changed.');return}
    if(!Number.isInteger(actual)||actual<=0){notify('Enter a positive whole-number good output before completing production.');return}
    if(actualMaterialUse.some(use=>!Number.isFinite(use.quantity)||use.quantity<0)||actualMaterialUse.every(use=>use.quantity===0)){notify('Enter valid actual material consumption before completing production.');return}
    if(usage.pouches<actual){notify('Pouch consumption must cover each good packet produced.');return}
    const missingMaterial=actualMaterialUse.find(use=>!materials.some(material=>material.name===use.name))
    if(missingMaterial){notify(`Cannot find ${missingMaterial.name} in raw material inventory.`);return}
    const insufficient=actualMaterialUse.find(use=>use.quantity>(materials.find(material=>material.name===use.name)?.qty??0))
    if(insufficient){notify(`Insufficient ${insufficient.name} for this production run.`);return}
    const productionProduct=products.find(product=>product.name==='Murukku 200 g')
    if(!productionProduct){notify('Murukku 200 g was not found in finished goods inventory.');return}
    const usageByName=new Map(actualMaterialUse.map(use=>[use.name,use.quantity]))
    const updatedMaterials=materials.map(material=>({...material,qty:material.qty-(usageByName.get(material.name)??0)}))
    const movements:LedgerRow[]=[]
    for(const use of actualMaterialUse.filter(item=>item.quantity>0)){
      const currentQty=materials.find(material=>material.name===use.name)?.qty??0
      const pouchWastage=use.name==='200 g Pouch'?Math.max(0,use.quantity-actual):0
      const issueQuantity=use.quantity-pouchWastage
      movements.push({id:nextLedgerId(ledger,movements.length),date:'27 Nov 2026 11:20',item:use.name,type:'Production Issue',source:'PR-1001',inQty:0,outQty:issueQuantity,balance:currentQty-issueQuantity,user:'Production Supervisor'})
      if(pouchWastage>0)movements.push({id:nextLedgerId(ledger,movements.length),date:'27 Nov 2026 11:20',item:use.name,type:'Production Wastage',source:'PR-1001',inQty:0,outQty:pouchWastage,balance:currentQty-use.quantity,user:'Production Supervisor'})
    }
    movements.push({id:nextLedgerId(ledger,movements.length),date:'27 Nov 2026 11:20',item:productionProduct.name,type:'Production Receipt',source:'PR-1001',inQty:actual,outQty:0,balance:productionProduct.stock+actual,user:'Production Supervisor'})
    setMaterials(updatedMaterials)
    setProducts(products.map(product=>product.name===productionProduct.name?{...product,stock:product.stock+actual}:product))
    setLedger([...movements,...ledger])
    notify('Production run saved; good output added to finished goods and stock ledger.')
  }
  return <>
    <PageHeader title="Production Runs" action={hasPermission(role,'production.manage')?<button className="btn primary" onClick={save} disabled={productionReceived>0}><Plus size={17}/> {productionReceived?'Production run completed':'Complete production run'}</button>:undefined}/>
    <div className="panel stock-summary"><div className="panel-head"><div><h3>Finished Goods Stock Summary</h3><p>Murukku 200 g · only good output is received</p></div><StatusBadge status={productionReceived?'Completed':'In progress'}/></div><div className="kpi-grid four"><Kpi icon={<Package/>} title="Opening stock" value={`${openingStock} packets`} detail="Before this run"/><Kpi icon={<Factory/>} title="Good production received" value={`${productionReceived} packets`} detail="Damaged/rejected excluded"/><Kpi icon={<PackageCheck/>} title="Current finished stock" value={`${finishedStock} packets`} detail="Shared finished-goods balance"/></div></div>
    <div className="kpi-grid four"><Kpi icon={<Factory/>} title="Expected Output" value="200" detail="packets"/><Kpi icon={<PackageCheck/>} title="Actual Good Output" value={String(actual)} detail="-6% yield variance" warning/><Kpi icon={<Scale/>} title="Cost per Packet" value={money(costPacket)} detail="Including overhead"/><Kpi icon={<AlertTriangle/>} title="Wastage" value="12" detail="6 damaged + 6 yield loss" warning/></div>
    <div className="production-grid"><div className="panel"><div className="panel-head"><h3>Production Run PR-1001</h3><StatusBadge status={productionReceived?'Completed':'Planned'}/></div><div className="form-grid"><label>Product<select><option>Murukku 200 g</option></select></label><label>Batch size<input value="200 packets" readOnly/></label><label>Production date<input type="date" value="2026-11-27" readOnly/></label><label>Actual good output<input type="number" min="1" step="1" value={actual} onChange={e=>setActual(Number(e.target.value))} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Actual flour used (kg)<input type="number" min="0" step="any" value={usage.flour} onChange={e=>setUsage({...usage,flour:Number(e.target.value)})} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Actual oil used (L)<input type="number" min="0" step="any" value={usage.oil} onChange={e=>setUsage({...usage,oil:Number(e.target.value)})} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Actual spice used (kg)<input type="number" min="0" step="any" value={usage.spice} onChange={e=>setUsage({...usage,spice:Number(e.target.value)})} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Actual pouches used<input type="number" min="0" step="1" value={usage.pouches} onChange={e=>setUsage({...usage,pouches:Number(e.target.value)})} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Actual cartons used<input type="number" min="0" step="1" value={usage.cartons} onChange={e=>setUsage({...usage,cartons:Number(e.target.value)})} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Damaged packaging<input value="6 pieces" readOnly/></label><label>Wastage<input value="6 packets" readOnly/></label><label>Labour cost<input type="number" value={labour} onChange={e=>setLabour(Number(e.target.value))} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label><label>Gas & power<input type="number" value={overhead} onChange={e=>setOverhead(Number(e.target.value))} readOnly={!hasPermission(role,'production.manage')||productionReceived>0}/></label></div></div><div className="panel"><div className="panel-head"><h3>Variance Analysis</h3></div><div className="variance"><span><b>Yield variance</b><em>-6%</em></span><div><i style={{width:'94%'}}/></div></div><div className="variance"><span><b>Oil consumption</b><em>+5%</em></span><div><i className="orange" style={{width:'105%'}}/></div></div><table className="simple-table"><tbody><tr><td>Raw material cost</td><td>{money(materialCost)}</td></tr><tr><td>Labour</td><td>{money(labour)}</td></tr><tr><td>Gas & power</td><td>{money(overhead)}</td></tr><tr className="total-row"><td>Total run cost</td><td>{money(cost)}</td></tr></tbody></table></div></div>
  </>
}

function rawMaterialLedgerSummary(material:Material,ledger:LedgerRow[]){
  const rows=ledger.filter(row=>row.item===material.name)
  const opening=rows.filter(row=>row.type==='Opening Balance').reduce((total,row)=>total+row.inQty-row.outQty,0)
  const purchases=rows.filter(row=>row.type==='Purchase Receipt').reduce((total,row)=>total+row.inQty,0)
  const productionIssue=rows.filter(row=>row.type==='Production Issue').reduce((total,row)=>total+row.outQty,0)
  const wastage=rows.filter(row=>row.type==='Production Wastage').reduce((total,row)=>total+row.outQty,0)
  const ledgerClosing=opening+rows.filter(row=>row.type!=='Opening Balance').reduce((total,row)=>total+row.inQty-row.outQty,0)
  return {opening,purchases,productionIssue,wastage,totalConsumed:productionIssue+wastage,ledgerClosing}
}

function RawInventory(){
  const {materials,ledger,role}=useApp()
  return <>
    <PageHeader title="Raw Material Inventory" action={hasPermission(role,'purchases.manage')?<NavLink className="btn primary" to="/purchases"><Plus size={17}/> Receive purchase</NavLink>:undefined}/>
    <div className="kpi-grid four">{materials.map(material=><Kpi key={material.id} icon={material.category==='Packaging'?<Package/>:<Boxes/>} title={material.name} value={`${material.qty} ${material.unit}`} detail={material.qty<=material.reorder?'Below reorder level':'Stock available'} warning={material.qty<=material.reorder}/>)}</div>
    <div className="panel"><div className="panel-head"><h3>Stock reconciliation</h3><p>Opening balances and posted ledger movements reconcile to available inventory.</p></div><Table headers={['Material','Opening','Purchases','Production Issue','Wastage','Total Consumed','Ledger Closing','Inventory Qty','Reconciliation']}>{materials.map(material=>{
      const summary=rawMaterialLedgerSummary(material,ledger)
      const reconciled=Math.abs(summary.ledgerClosing-material.qty)<1e-9
      return <tr key={material.id}><td><strong>{material.name}</strong></td><td>{summary.opening} {material.unit}</td><td>{summary.purchases} {material.unit}</td><td>{summary.productionIssue} {material.unit}</td><td>{summary.wastage} {material.unit}</td><td>{summary.totalConsumed} {material.unit}</td><td><b>{summary.ledgerClosing} {material.unit}</b></td><td>{material.qty} {material.unit}</td><td><StatusBadge status={reconciled?'Reconciled':'Mismatch'}/></td></tr>
    })}</Table></div>
    <div className="panel"><Table headers={['Material ID','Material','Category','Available','Reorder','Average Cost','Status']}>{materials.map(material=><tr key={material.id}><td>{material.id}</td><td><strong>{material.name}</strong></td><td>{material.category}</td><td><b>{material.qty} {material.unit}</b></td><td>{material.reorder} {material.unit}</td><td>{money(material.cost)}</td><td><StatusBadge status={material.qty<=material.reorder?'Low':'Available'}/></td></tr>)}</Table></div>
  </>
}

function FinishedGoods(){
  const {products,ledger}=useApp()
  const productionReceived=ledger.filter(row=>row.type==='Production Receipt').reduce((total,row)=>total+row.inQty,0)
  const dispatched=ledger.filter(row=>row.type==='Sales Dispatch').reduce((total,row)=>total+row.outQty,0)
  const openingStock=(products[0]?.stock??0)-productionReceived+dispatched
  return <><PageHeader title="Finished Goods"/><div className="kpi-grid four"><Kpi icon={<PackageCheck/>} title="Opening Stock" value={`${openingStock} packets`} detail="Before production"/><Kpi icon={<Factory/>} title="Good Production Received" value={`${productionReceived} packets`} detail="Damaged/rejected excluded"/><Kpi icon={<Truck/>} title="Sales Dispatched" value={`${dispatched} packets`} detail="Recorded dispatches"/><Kpi icon={<Boxes/>} title="Current Finished Stock" value={`${products[0]?.stock??0} packets`} detail="Available balance"/></div><div className="panel"><Table headers={['Product','Pack Size','Opening','Good Production','Dispatched','Current Stock','Status']}>{products.map(product=><tr key={product.id}><td><strong>{product.name}</strong></td><td>{product.pack}</td><td>{openingStock}</td><td>{productionReceived}</td><td>{dispatched}</td><td><b>{product.stock}</b></td><td><StatusBadge status={product.stock>openingStock?'Available':'Low Stock'}/></td></tr>)}</Table></div></>
}

function StockLedger(){
  const {ledger}=useApp();const [query,setQuery]=useState('');const [type,setType]=useState('All types')
  const visibleRows=ledger.filter(row=>(type==='All types'||row.type===type)&&`${row.item} ${row.type} ${row.source}`.toLowerCase().includes(query.toLowerCase()))
  return <><PageHeader title="Stock Ledger"/><div className="toolbar"><div className="search table-search"><Search size={17}/><input value={query} onChange={event=>setQuery(event.target.value)} placeholder="Search movements"/></div><select value={type} onChange={event=>setType(event.target.value)}><option>All types</option><option>Opening Balance</option><option>Purchase Receipt</option><option>Production Issue</option><option>Production Wastage</option><option>Production Receipt</option><option>Sales Dispatch</option></select></div><div className="panel"><Table headers={['Transaction ID','Date & Time','Item','Type','Source','Stock In','Stock Out','Closing','User']}>{visibleRows.map(row=><tr key={row.id}><td><strong>{row.id}</strong></td><td>{row.date}</td><td>{row.item}</td><td>{row.type}</td><td>{row.source}</td><td className="green-text">{row.inQty||'-'}</td><td className="danger-text">{row.outQty||'-'}</td><td><b>{row.balance}</b></td><td>{row.user}</td></tr>)}</Table></div></>
}

function Purchases(){
  const {materials,setMaterials,ledger,setLedger,notify,role}=useApp();const [qty,setQty]=useState(benchmarkPurchase.quantity)
  const flour=materials.find(material=>material.name==='Flour')
  const purchaseRows=ledger.filter(row=>row.type==='Purchase Receipt')
  const purchaseValue=purchaseRows.reduce((total,row)=>total+row.inQty*benchmarkPurchase.rate,0)
  const receive=()=>{
    if(!hasPermission(role,'purchases.manage'))return
    if(!Number.isFinite(qty)||qty<=0){notify('Enter a positive purchase quantity.');return}
    if(ledger.some(row=>row.source===benchmarkPurchase.id)){notify(`Purchase ${benchmarkPurchase.id} is already recorded; inventory was not changed.`);return}
    if(!flour){notify('Flour was not found in raw material inventory.');return}
    const newQuantity=flour.qty+qty
    const weightedCost=(flour.qty*flour.cost+qty*benchmarkPurchase.rate)/newQuantity
    setMaterials(materials.map(material=>material.id===flour.id?{...material,qty:newQuantity,cost:weightedCost}:material))
    setLedger([{id:nextLedgerId(ledger),date:'27 Nov 2026 08:00',item:flour.name,type:'Purchase Receipt',source:benchmarkPurchase.id,inQty:qty,outQty:0,balance:newQuantity,user:'Factory Admin'},...ledger])
    notify('Purchase receipt recorded.')
  }
  return <>
    <PageHeader title="Purchases" action={hasPermission(role,'purchases.manage')?<button className="btn primary" onClick={receive}><Plus size={17}/> Receive flour purchase</button>:undefined}/>
    <div className="kpi-grid four"><Kpi icon={<Truck/>} title="Purchase Value" value={money(purchaseValue)} detail={`${purchaseRows.reduce((total,row)=>total+row.inQty,0)} kg at ₹${benchmarkPurchase.rate}/kg`}/><Kpi icon={<Scale/>} title="Weighted Average" value={money(flour?.cost??0)} detail="Based on opening stock and receipts"/><Kpi icon={<Boxes/>} title="Closing Flour" value={`${flour?.qty??0} kg`} detail="Current inventory balance"/><Kpi icon={<ReceiptText/>} title="Purchase Tax" value="GST extra" detail={`Before tax ${money(purchaseValue)}`}/></div>
    <div className="panel"><div className="panel-head"><h3>Purchase register</h3></div><div className="form-inline"><label>Quantity (kg)<input type="number" min="0.01" step="any" value={qty} onChange={event=>setQty(Number(event.target.value))} readOnly={!hasPermission(role,'purchases.manage')}/></label><label>Rate / kg<input value={money(benchmarkPurchase.rate)} readOnly/></label><label>Invoice<input value={benchmarkPurchase.id} readOnly/></label></div><Table headers={['Purchase ID','Date','Supplier','Material','Qty','Rate','Value','Status']}>{purchaseRows.map(row=><tr key={row.id}><td><strong>{row.source}</strong></td><td>{row.date}</td><td>Agri Supplies</td><td>{row.item}</td><td>{row.inQty} kg</td><td>{money(benchmarkPurchase.rate)}</td><td><b>{money(row.inQty*benchmarkPurchase.rate)}</b></td><td><StatusBadge status="Received"/></td></tr>)}</Table></div>
  </>
}

function CostAnalysis(){const rawMaterialCost=1725+1470+240;const packagingCost=485+135;const materialCost=rawMaterialCost+packagingCost;const labour=1200;const power=600;const total=materialCost+labour+power;const packet=total/188;return <><PageHeader title="Cost Analysis"/><div className="kpi-grid four"><Kpi icon={<Boxes/>} title="Raw Material" value={money(rawMaterialCost)} detail="Flour, oil and spice"/><Kpi icon={<Package/>} title="Packaging" value={money(packagingCost)} detail="Pouches and cartons"/><Kpi icon={<CircleDollarSign/>} title="Total Production Cost" value={money(total)} detail="Including overhead"/><Kpi icon={<Scale/>} title="Cost per Good Packet" value={money(packet)} detail="188 good packets"/></div><div className="cost-grid"><div className="panel"><div className="panel-head"><h3>Run Cost Breakdown</h3></div>{[['Flour · 40 kg @ weighted avg 43.125',money(1725)],['Cooking oil · 10.5 L @ ₹140',money(1470)],['Salt and spice · 1.2 kg',money(240)],['Pouches · 194 pieces',money(485)],['Cartons · 9 pieces',money(135)],['Labour',money(labour)],['Gas & power',money(power)]].map(r=><div className="cost-row" key={r[0]}><span>{r[0]}</span><b>{r[1]}</b></div>)}<div className="cost-row total"><span>Total production cost</span><b>{money(total)}</b></div></div><div className="panel"><div className="panel-head"><h3>Selling Margin</h3></div><div className="margin"><span>Selling price</span><strong>₹50.00</strong></div><div className="margin"><span>Cost per packet</span><strong>{money(packet)}</strong></div><div className="margin positive"><span>Approximate gross margin</span><strong>{money(50-packet)}</strong></div><p className="method-note"><b>Valuation method:</b> Flour uses weighted average costing: ((100 × ₹42) + (60 × ₹45)) / 160 = ₹43.125/kg.</p></div></div></>}

function Invoices(){
  const {role,orders,setOrders,userName,customers,products,payments,notify}=useApp()
  const [preview,setPreview]=useState(false)
  const permitted=role==='Salesman'?orders.filter(order=>order.salesman===userName):orders
  const invoiceOrders=permitted.filter(order=>order.status==='Invoiced')
  const pendingInvoices=permitted.filter(order=>order.status==='Dispatched')
  const invoiceBalances=calculateInvoiceBalances(orders,customers,payments)
  const retailerInvoice=invoiceBalances.find(invoice=>invoice.customerName==='Retailer A'&&invoiceOrders.some(order=>order.id===invoice.order.id))
  const previewOrder=retailerInvoice?.order
  const previewCustomer=customers.find(customer=>customer.id===retailerInvoice?.customerId)
  const previewProduct=products.find(product=>product.name===previewOrder?.product)
  const previewTaxable=(previewOrder?.qty??0)*(previewProduct?.price??0)
  const previewTax=(retailerInvoice?.total??0)-previewTaxable
  const generate=(id:string)=>{if(!hasPermission(role,'invoices.manage'))return;const order=orders.find(item=>item.id===id);if(!order||order.status!=='Dispatched')return;if(!customers.some(customer=>customer.name===order.customer)){notify(`Cannot invoice ${id}: customer ${order.customer} was not found.`);return}setOrders(orders.map(item=>item.id===id?{...item,status:'Invoiced'}:item));notify(`GST invoice generated for ${id}`)}
  const createInvoice=(order:Order)=>{
    const customer=customers.find(item=>item.name===order.customer)
    const product=products.find(item=>item.name===order.product)
    const taxable=order.qty*(product?.price??0)
    const tax=order.amount-taxable
    const outstanding=invoiceBalances.find(invoice=>invoice.order.id===order.id)?.outstanding
    return <tr key={order.id}><td><strong>{invoiceIdForOrder(order)}</strong></td><td>{order.date}</td><td>{order.customer}</td><td>{money(taxable)}</td><td>{customer?.state==='Tamil Nadu'?money(tax/2):'-'}</td><td>{customer?.state==='Tamil Nadu'?money(tax/2):'-'}</td><td>{customer?.state==='Karnataka'?money(tax):'-'}</td><td><b>{money(order.amount)}</b></td><td><b>{money(outstanding??order.amount)}</b></td><td><StatusBadge status="Invoiced"/></td><td/></tr>
  }
  return <>
    <PageHeader title="GST Invoices" action={retailerInvoice?<button className="btn primary" onClick={()=>setPreview(true)}><ReceiptText size={17}/> Preview invoice</button>:undefined}/>
    <div className="kpi-grid four"><Kpi icon={<ReceiptText/>} title="Invoices in scope" value={String(invoiceOrders.length)} detail="Based on your access"/><Kpi icon={<Users/>} title="Retailer A" value={retailerInvoice?'Tamil Nadu':'—'} detail={retailerInvoice?'Assigned customer':'No assigned invoice'}/><Kpi icon={<CircleDollarSign/>} title="Retailer A invoice" value={retailerInvoice?money(retailerInvoice.total):'—'} detail={retailerInvoice?'Issued invoice total':'No issued invoice'}/><Kpi icon={<Truck/>} title="Pending invoicing" value={String(pendingInvoices.length)} detail="Dispatched orders"/></div>
    <div className="panel"><Table headers={['Invoice','Date','Customer','Taxable','CGST','SGST','IGST','Total','Outstanding','Status','Action']}>{invoiceOrders.map(createInvoice)}{pendingInvoices.map(order=><tr key={order.id}><td>—</td><td>{order.date}</td><td>{order.customer}</td><td>{money(order.qty*(products.find(product=>product.name===order.product)?.price??0))}</td><td colSpan={4}>Ready to invoice</td><td>—</td><td><StatusBadge status="Dispatched"/></td><td>{hasPermission(role,'invoices.manage')&&<button className="btn small" onClick={()=>generate(order.id)}>Generate</button>}</td></tr>)}</Table>{!invoiceOrders.length&&!pendingInvoices.length&&<p className="muted">No invoices are available for this account.</p>}</div>
    {preview&&retailerInvoice&&<Modal title={`GST Invoice ${retailerInvoice.id}`} onClose={()=>setPreview(false)}><div className="invoice-preview"><div><strong>FactoryFlow Foods Pvt. Ltd.</strong><span>{previewCustomer?.gstin??''} · {previewCustomer?.state??''}</span></div><div className="invoice-meta"><span>Invoice <b>{retailerInvoice.id}</b></span><span>Customer <b>{retailerInvoice.customerName}</b></span></div><Table headers={['Description','HSN','Qty','Rate','Taxable']}>{[<tr key={retailerInvoice.order.id}><td>{previewProduct?.name??retailerInvoice.order.product}</td><td>{previewProduct?.hsn??'—'}</td><td>{retailerInvoice.order.qty}</td><td>{money(previewProduct?.price??0)}</td><td>{money(previewTaxable)}</td></tr>]}</Table><div className="invoice-totals">{previewCustomer?.state==='Tamil Nadu'?<><span>CGST {(previewProduct?.gst??0)/2}% <b>{money(previewTax/2)}</b></span><span>SGST {(previewProduct?.gst??0)/2}% <b>{money(previewTax/2)}</b></span></>:<span>IGST {previewProduct?.gst??0}% <b>{money(previewTax)}</b></span>}<span>Invoice total <b>{money(retailerInvoice.total)}</b></span><span className="grand">Outstanding <b>{money(retailerInvoice.outstanding)}</b></span></div><div className="modal-actions"><button className="btn ghost"><Printer size={16}/> Print</button><button className="btn primary"><Download size={16}/> Download PDF</button></div></div></Modal>}
  </>
}

function Payments(){
  const {customers,orders,notify,role,payments,setPayments}=useApp()
  const [modal,setModal]=useState(false)
  const [amount,setAmount]=useState('')
  const [selectedInvoiceId,setSelectedInvoiceId]=useState('')
  const [method,setMethod]=useState('Bank transfer')
  const submissionInProgress=useRef(false)
  const invoiceBalances=calculateInvoiceBalances(orders,customers,payments)
  const availableInvoices=invoiceBalances.filter(invoice=>invoice.outstanding>0&&invoice.customerId)
  const selectedInvoice=availableInvoices.find(invoice=>invoice.id===selectedInvoiceId)??availableInvoices[0]
  const totalInvoiced=invoiceBalances.reduce((total,invoice)=>total+invoice.total,0)
  const totalPaid=invoiceBalances.reduce((total,invoice)=>total+invoice.paid,0)
  const totalOutstanding=invoiceBalances.reduce((total,invoice)=>total+invoice.outstanding,0)
  const overdueCustomers=customers.filter(customer=>calculateCustomerOutstanding(customer.id,invoiceBalances)>0).length
  const amountValue=Number(amount)
  const openPaymentForm=()=>{
    submissionInProgress.current=false
    setSelectedInvoiceId(availableInvoices[0]?.id??'')
    setAmount('')
    setModal(true)
  }
  const paymentRows=payments.map((payment,index)=>{
    const invoiceId=getPaymentInvoiceId(payment)
    const customerId=getPaymentCustomerId(payment,customers)
    const invoice=invoiceBalances.find(item=>item.id===invoiceId&&item.customerId===customerId)
    const cumulativePaid=payments.slice(0,index+1).filter(item=>getPaymentInvoiceId(item)===invoiceId&&getPaymentCustomerId(item,customers)===customerId).reduce((total,item)=>total+item.amount,0)
    const balance=invoice?Math.max(0,invoice.total-cumulativePaid):undefined
    const customer=customers.find(item=>item.id===customerId)
    return <tr key={payment.id}><td>{payment.date}</td><td>{(invoice?.id??invoiceId)||'—'}</td><td>{customer?.name??payment.customer??'—'}</td><td>{payment.method}</td><td><b>{money(payment.amount)}</b></td><td><b className={balance?'danger-text':''}>{balance===undefined?'—':money(balance)}</b></td></tr>
  })
  const record=()=>{
    if(!hasPermission(role,'payments.manage'))return
    if(submissionInProgress.current)return
    if(!selectedInvoice){notify('There are no issued invoices with an outstanding balance.');return}
    if(!Number.isFinite(amountValue)||amountValue<=0||amountValue>selectedInvoice.outstanding){notify(`Payment must be between ₹0.01 and ${money(selectedInvoice.outstanding)}.`);return}
    const payment:Payment={id:`PAY-${1001+payments.length}`,invoiceId:selectedInvoice.id,customerId:selectedInvoice.customerId,amount:amountValue,date:'27 Nov 2026',method}
    if(payments.some(item=>item.id===payment.id)){notify('This payment has already been recorded.');return}
    submissionInProgress.current=true
    setPayments([...payments,payment])
    setModal(false);notify('Demo payment recorded and receivable updated')
  }
  return <>
    <PageHeader title="Payments & Receivables" action={hasPermission(role,'payments.manage')?<button className="btn primary" onClick={openPaymentForm} disabled={!availableInvoices.length}><Plus size={17}/> Record payment</button>:undefined}/>
    <div className="kpi-grid four"><Kpi icon={<CircleDollarSign/>} title="Invoice Total" value={money(totalInvoiced)} detail="Issued invoices"/><Kpi icon={<Check/>} title="Amount Received" value={money(totalPaid)} detail="Payments linked to invoices"/><Kpi icon={<WalletCards/>} title="Outstanding" value={money(totalOutstanding)} detail="Invoice totals less payments" warning={totalOutstanding>0}/><Kpi icon={<Users/>} title="Overdue Accounts" value={String(overdueCustomers)} detail="Customers with open balances" warning={overdueCustomers>0}/></div>
    <div className="bottom-grid"><div className="panel"><div className="panel-head"><h3>Payment history</h3></div><Table headers={['Date','Invoice','Customer','Method','Paid','Outstanding after payment']}>{paymentRows}</Table>{!paymentRows.length&&<p className="muted">No payments have been received.</p>}</div><div className="panel"><div className="panel-head"><h3>Customer dues</h3></div>{customers.map(customer=>{const outstanding=calculateCustomerOutstanding(customer.id,invoiceBalances);return <div className="list-row" key={customer.id}><div className="row-icon"><Users size={17}/></div><div><strong>{customer.name}</strong><span>{customer.type}</span></div><b className={outstanding?'danger-text':''}>{money(outstanding)}</b></div>})}</div></div>
    {modal&&hasPermission(role,'payments.manage')&&<Modal title="Record payment" onClose={()=>setModal(false)}><div className="form-grid"><label>Customer<input value={selectedInvoice?.customerName??''} readOnly/></label><label>Invoice<select value={selectedInvoice?.id??''} onChange={event=>setSelectedInvoiceId(event.target.value)}>{availableInvoices.map(invoice=><option key={invoice.id} value={invoice.id}>{invoice.id} · Outstanding {money(invoice.outstanding)}</option>)}</select></label><label>Amount<input type="number" min="0.01" max={selectedInvoice?.outstanding??0} step="0.01" value={amount} onChange={event=>setAmount(event.target.value)}/></label><label>Payment method<select value={method} onChange={event=>setMethod(event.target.value)}><option>Bank transfer</option><option>UPI</option><option>Cash</option></select></label></div>{selectedInvoice&&<p className="muted">Current outstanding: {money(selectedInvoice.outstanding)}</p>}{selectedInvoice&&amountValue>selectedInvoice.outstanding&&<div className="form-error">Payment exceeds the outstanding amount of {money(selectedInvoice.outstanding)}.</div>}<button className="btn primary" disabled={!selectedInvoice||amountValue<=0||amountValue>selectedInvoice.outstanding} onClick={record}>Save payment</button></Modal>}
  </>
}

function Reports(){
  const {notify,role}=useApp()
  const reports=[
    {name:'Sales Register',permission:'reports.sales' as const},{name:'Customer-wise Sales',permission:'reports.sales' as const},
    {name:'Product-wise Sales',permission:'reports.sales' as const},{name:'GST Summary',permission:'reports.gst' as const},
    {name:'Purchase Register',permission:'reports.gst' as const},{name:'Raw Material Stock Report',permission:'audit.view' as const},
    {name:'Finished Goods Stock Report',permission:'audit.view' as const},{name:'Stock Ledger',permission:'audit.view' as const},
    {name:'Production Report',permission:'reports.production' as const},{name:'Planned vs Actual Consumption',permission:'reports.production' as const},
    {name:'Wastage Report',permission:'reports.production' as const},{name:'Cost per Packet Report',permission:'reports.cost' as const},
    {name:'Payments and Collections',permission:'reports.gst' as const},{name:'Outstanding Receivables',permission:'reports.gst' as const},
    {name:'Executive Business Summary',permission:'reports.owner' as const},
  ].filter(report=>hasPermission(role,report.permission))
  const exportReport=(type:string)=>{notify(`${type} export prepared for demo report`)}
  return <><PageHeader title="Reports & Audit" action={<button className="btn primary" onClick={()=>exportReport('CSV')}><Download size={17}/> Export CSV</button>}/><div className="toolbar"><div className="date-filter"><input type="date" defaultValue="2026-11-01"/><span>to</span><input type="date" defaultValue="2026-11-27"/></div><button className="btn ghost" onClick={()=>exportReport('Excel')}>Excel</button><button className="btn ghost" onClick={()=>exportReport('PDF')}>PDF</button></div><div className="report-grid">{reports.map((report,i)=><button className="report-card" key={report.name} onClick={()=>exportReport(report.name)}><div className={`report-icon ${i%3===0?'blue':''}`}><FileText size={20}/></div><div><strong>{report.name}</strong><span>Updated 27 Nov 2026</span></div><Download size={17}/></button>)}</div></>
}

function SimplePage({title}:{title:string}){
  const {role,setMaterials,setCustomers,setProducts,setOrders,setLedger,setPayments,notify}=useApp()
  const [confirmReset,setConfirmReset]=useState(false)
  const resetDemoData=()=>{
    if(role!=='Owner')return
    setMaterials(initialMaterials.map(material=>({...material})))
    setCustomers(initialCustomers.map(customer=>({...customer})))
    setProducts(initialProducts.map(product=>({...product})))
    setOrders(initialOrders.map(order=>({...order})))
    setLedger(initialLedger.map(row=>({...row})))
    setPayments(initialPayments.map(payment=>({...payment})))
    setConfirmReset(false)
    notify('Demo data reset to the original benchmark opening state.')
  }
  return <>
    <PageHeader title={title}/>
    <div className="panel simple-empty"><div className="row-icon"><Settings size={22}/></div><h3>{title}</h3><p>This demo workspace is ready for {title.toLowerCase()} configuration.</p>{title==='Settings'&&<p className="security-note">These are frontend demo permissions only. A production API must independently authenticate users and enforce the same role permissions on every protected endpoint.</p>}{title==='User Management'&&<p className="security-note">Role assignments in this prototype use predefined demo accounts.</p>}</div>
    {title==='Settings'&&role==='Owner'&&<div className="panel"><div className="panel-head"><div><h3>Demo data</h3><p>Restore the original benchmark opening stock and transactions in this browser.</p></div><button className="btn" onClick={()=>setConfirmReset(true)}>Reset Demo Data</button></div><p className="muted">Demo accounts and application code are not affected.</p></div>}
    {confirmReset&&role==='Owner'&&<Modal title="Reset demo data?" onClose={()=>setConfirmReset(false)}><p>This will replace all saved demo stock, orders, customers, payments, and ledger entries with the original benchmark opening data. This action cannot be undone.</p><div className="modal-actions"><button className="btn ghost" onClick={()=>setConfirmReset(false)}>Cancel</button><button className="btn primary" onClick={resetDemoData}>Confirm Reset Demo Data</button></div></Modal>}
  </>
}

export default function App(){
  return <BrowserRouter><AppProvider><Routes><Route path="/login" element={<Login/>}/><Route path="/*" element={<Protected/>}/></Routes></AppProvider></BrowserRouter>
}
