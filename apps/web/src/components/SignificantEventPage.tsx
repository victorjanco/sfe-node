import { useState, useEffect } from 'react';
import { apiGet } from '../api/client';
import { BranchOffice, PointSale } from '../types';
import { SignificantEventList } from './SignificantEventList';

export function SignificantEventPage() {
  const [branches, setBranches] = useState<BranchOffice[]>([]);
  const [pointsSale, setPointsSale] = useState<PointSale[]>([]);

  useEffect(() => {
    apiGet<BranchOffice[]>('/branch_office/get_list_enabled')
      .then(setBranches)
      .catch(() => {});

    apiGet<PointSale[]>('/catalog/point_sale/get_list_enabled')
      .then(setPointsSale)
      .catch(() => {});
  }, []);

  return <SignificantEventList branches={branches} pointsSale={pointsSale} />;
}
