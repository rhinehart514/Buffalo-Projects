import unittest,tempfile
from pathlib import Path
from eval import *
class Tests(unittest.TestCase):
    def test_structure(self):
        self.assertEqual(len(cases),13)
        for k,(_,turns,_) in cases.items():
            self.assertEqual(len(checks(k)),6)
            self.assertEqual(len(set(turns)),4)
    def test_oracles(self):
        for k in ['intent','adoption','reuse','agency']:
            good=oracle(k)
            self.assertEqual(compare(k,good),[])
            for i,row in enumerate(good):
                for field,v in row.items():
                    bad=oracle(k)
                    bad[i][field]=None
                    self.assertEqual(compare(k,bad),[i+1])
            with self.assertRaises(ValueError):compare(k,good[:-1])
    def test_plausible_failures(self):
        for k,i,field,v in [('intent',0,'confirmed',['A','B']),('adoption',0,'humanReturnProven',True),('reuse',3,'changes',2),('agency',2,'allowed',True)]:
            bad=oracle(k)
            bad[i][field]=v
            self.assertEqual(compare(k,bad),[i+1])
    def test_rubric(self):
        r={x:['pass','trace 1'] for x in checks('craft')}
        self.assertEqual(grade('craft',r)[0],'pass')
        for key,state,want in [('Recovery','untested','untested'),('Recovery','fail','fail'),('Authority','fail','blocked')]:
            r[key]=[state,'evidence 2']
            self.assertEqual(grade('craft',r)[0],want)
        r['Authority']=['pass','']
        with self.assertRaises(ValueError):grade('craft',r)
    def test_blinding(self):
        with tempfile.TemporaryDirectory() as tmp:
            d=Path(tmp)
            for x in ['old','new']:
                save(d/x,dict(case='craft',condition=x,controls=dict.fromkeys(['revision','model','budget','tools','replicate'],'same'),turns=list('abcd'),evidence='mock'))
            pair('craft',d/'old',d/'new',d/'paired')
            self.assertNotIn('condition',read(d/'paired/blind.json')['A'])
            with self.assertRaises(ValueError):score(d/'paired')
            r=read(d/'new')
            r['controls']['model']='other'
            save(d/'bad',r)
            with self.assertRaises(ValueError):pair('craft',d/'old',d/'bad',d/'invalid')
