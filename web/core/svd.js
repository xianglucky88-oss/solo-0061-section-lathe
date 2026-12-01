// 3x3 奇异值分解，用于最小二乘刚性配准。
// 做法：对对称矩阵 M^T M 做双侧 Jacobi 特征分解得到 V 和奇异值，
// 再由 u_i = M v_i / s_i 得到 U，满足 M = U * diag(S) * V^T。
function identity3() { return [[1,0,0],[0,1,0],[0,0,1]]; }
function transpose(m) { return m[0].map((_,j)=>m.map(row=>row[j])); }
function mul(a,b) {
  const out=[[0,0,0],[0,0,0],[0,0,0]];
  for(let i=0;i<3;i++) for(let j=0;j<3;j++) {
    let sum=0;
    for(let k=0;k<3;k++) sum+=a[i][k]*b[k][j];
    out[i][j]=sum;
  }
  return out;
}
function eigenSymmetric(A0) {
  const A=A0.map(row=>row.slice()), V=identity3();
  for(let sweep=0;sweep<60;sweep++) {
    let off=0;
    for(let p=0;p<3;p++) for(let q=p+1;q<3;q++) off+=A[p][q]*A[p][q];
    if(off<=1e-30) break;
    for(let p=0;p<3;p++) for(let q=p+1;q<3;q++) {
      if(Math.abs(A[p][q])<=1e-300) continue;
      const tau=(A[q][q]-A[p][p])/(2*A[p][q]);
      const t=(tau>=0?1:-1)/(Math.abs(tau)+Math.hypot(tau,1));
      const c=1/Math.hypot(t,1), s=t*c;
      // A <- J^T A J，V <- V J
      for(let k=0;k<3;k++) {
        const akp=A[k][p], akq=A[k][q];
        A[k][p]=c*akp-s*akq; A[k][q]=s*akp+c*akq;
      }
      for(let k=0;k<3;k++) {
        const apk=A[p][k], aqk=A[q][k];
        A[p][k]=c*apk-s*aqk; A[q][k]=s*apk+c*aqk;
      }
      for(let k=0;k<3;k++) {
        const vkp=V[k][p], vkq=V[k][q];
        V[k][p]=c*vkp-s*vkq; V[k][q]=s*vkp+c*vkq;
      }
    }
  }
  return {values:[A[0][0],A[1][1],A[2][2]],V};
}
export function svd3(M) {
  const Mt=transpose(M);
  const {values,V}=eigenSymmetric(mul(Mt,M));
  // 按奇异值从大到小排序，保证反射修正落在最小奇异值方向。
  const order=[0,1,2].sort((a,b)=>values[b]-values[a]);
  const S=order.map(i=>Math.sqrt(Math.max(0,values[i])));
  const vCols=order.map(i=>V.map(row=>row[i]));
  // u_i = M v_i / s_i；奇异值过小时该方向在值域中没有约束，
  // 用前面的列正交补全，保证 U 仍是正交矩阵。
  const uCols=[];
  for(let i=0;i<3;i++) {
    let u;
    if(S[i]>1e-10) u=vMul(M,vCols[i]).map(x=>x/S[i]);
    else {
      u=orthogonalTo(uCols);
    }
    uCols.push(unit(u));
  }
  return {U:transpose(uCols),S,V:transpose(vCols)};
}
function vMul(m,v){return m.map(row=>row.reduce((sum,_,k)=>sum+row[k]*v[k],0));}
function unit(v){const l=Math.hypot(...v)||1;return v.map(x=>x/l);}
function orthogonalTo(cols) {
  const basis=[[1,0,0],[0,1,0],[0,0,1]].sort((a,b)=>Math.hypot(...b)-Math.hypot(...a));
  for(const candidate of basis) {
    let v=candidate.slice();
    for(const c of cols) {
      const dot=v.reduce((s,x,k)=>s+x*c[k],0);
      v=v.map((x,k)=>x-dot*c[k]);
    }
    if(Math.hypot(...v)>1e-9) return v;
  }
  return [0,0,1];
}
